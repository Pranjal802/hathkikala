import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import User from '../models/User.js';
import Order from '../models/Order.js';
import type { Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import type { RegisterDto, LoginDto } from "../dtos/AuthDtos.js";
import { toUserResponse } from "../utils/toUserResponse.js";
import {
  sendWelcomeEmail,
  sendPasswordResetEmail,
} from "../services/emailService.js";
import { getJwtSecret } from "../config/jwt-strategy.js";
import {
  sendVerificationEmailViaAppsScript,
  verifyCodeInAppsScript,
  logVerifiedUserToSheet,
} from "../services/appsScriptEmailService.js";

const VERIFICATION_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function hashVerificationCode(email: string, code: string): string {
  return crypto.createHash('sha256').update(`${email.trim().toLowerCase()}:${code.trim()}`).digest('hex');
}

function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateVerificationCode(email: string) {
  const code = crypto.randomInt(100000, 1000000).toString();
  const hashedCode = hashVerificationCode(email, code);
  return { code, hashedCode };
}

function buildVerificationPageUrl(email: string): string {
  const frontendUrl = (process.env.FRONTEND_URL || 'https://hathkikala-lwdc.vercel.app').replace(/\/+$/, '');
  return `${frontendUrl}/verify-email?email=${encodeURIComponent(email)}`;
}

async function autoLinkGuestOrders(userId: any, email?: string, phone?: string) {
  try {
    const queryConditions: any[] = [];
    if (email) queryConditions.push({ guestEmail: email.toLowerCase() });
    if (phone) queryConditions.push({ guestPhone: phone });
    if (queryConditions.length === 0) return;

    const count = await Order.countDocuments({
      isGuestOrder: true,
      $or: queryConditions,
    });

    if (count > 0) {
      console.log(`\n🔗 [AUTO-LINK]: Linking ${count} past guest orders for user ${email || phone}...\n`);
      await Order.updateMany(
        {
          isGuestOrder: true,
          $or: queryConditions,
        },
        {
          $set: {
            userId: userId,
            isGuestOrder: false,
          },
        }
      );
    }
  } catch (err) {
    console.error('Error auto-linking guest orders:', err);
  }
}

const isProd =
  process.env.NODE_ENV === "production" ||
  Boolean(process.env.RAILWAY_ENVIRONMENT) ||
  Boolean(process.env.RAILWAY_PUBLIC_DOMAIN);
const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? ("none" as const) : ("lax" as const),
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms — keep in sync with JWT_EXPIRES_IN
};

// POST /api/auth/register - Sign up user & send email verification link
export async function signup(req: Request, res: Response) {
  const { name, username, email, phone, password } = req.body as RegisterDto;
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = (name?.trim() || username?.trim() || normalizedEmail.split('@')[0] || 'Customer') as string;
  const userPhone = phone?.trim() ? phone.trim() : undefined;

  const duplicateConditions: Record<string, unknown>[] = [{ email: normalizedEmail }];
  if (userPhone) {
    duplicateConditions.push({ phone: userPhone });
  }

  const existingUser = await User.findOne({ $or: duplicateConditions });
  if (existingUser) {
    if (!existingUser.isEmailVerified && existingUser.email === normalizedEmail) {
      throw new AppError(
        "An account with this email already exists and is awaiting verification. Please check your email or resend the verification link.",
        409,
        "EMAIL_EXISTS_UNVERIFIED",
        { email: existingUser.email }
      );
    }

    throw new AppError(
      "An account with this email or phone number already exists. Please log in instead.",
      409,
      "DUPLICATE_ACCOUNT"
    );
  }

  const { code, hashedCode } = generateVerificationCode(normalizedEmail);
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
  const passwordHash = await bcrypt.hash(password, parseInt(process.env.SALT_ROUNDS || "10", 10));

  const newUser = await User.create({
    name: displayName,
    email: normalizedEmail,
    ...(userPhone ? { phone: userPhone } : {}),
    password: passwordHash,
    isEmailVerified: false,
    emailVerificationToken: hashedCode,
    emailVerificationExpires: expiresAt,
  });

  const verificationUrl = buildVerificationPageUrl(newUser.email);
  const emailResult = await sendVerificationEmailViaAppsScript({
    name: newUser.name,
    email: newUser.email,
    code,
    verificationUrl,
  });

  return res.status(201).json({
    success: true,
    requiresVerification: true,
    emailSent: emailResult.success,
    email: newUser.email,
    message: emailResult.success
      ? "Your account has been created successfully! Please check your email for the 6-digit verification code."
      : "Your account has been created, but we couldn't send the verification email right now. Please try Resend Verification Code shortly.",
  });
}

// GET/POST /api/auth/verify-email - Verify email via 6-digit code (with Google Sheets) or legacy token
export async function verifyEmail(req: Request, res: Response) {
  const rawEmailInput = (req.body?.email ?? req.query?.email) as unknown;
  const rawCodeInput = (req.body?.code ?? req.query?.code) as unknown;
  const rawTokenInput = (req.body?.token ?? req.query?.token) as unknown;

  const email = typeof rawEmailInput === 'string' ? rawEmailInput.trim().toLowerCase() : '';
  const code = typeof rawCodeInput === 'string' ? rawCodeInput.replace(/\s+/g, '').trim() : '';
  const rawToken = typeof rawTokenInput === 'string' ? rawTokenInput.trim() : '';

  if (email && code) {
    if (!/^\d{6}$/.test(code)) {
      throw new AppError("Please enter a valid 6-digit verification code.", 400, "INVALID_CODE");
    }

    const user = await User.findOne({ email }).select(
      "+emailVerificationToken +emailVerificationExpires +emailVerificationUsedToken"
    );
    if (!user) {
      throw new AppError("No account found with this email address.", 404, "USER_NOT_FOUND");
    }

    const hashedCode = hashVerificationCode(email, code);

    if (user.isEmailVerified || user.emailVerificationUsedToken === hashedCode) {
      throw new AppError(
        "Email is already verified. This verification code has already been used.",
        400,
        "ALREADY_VERIFIED"
      );
    }

    if (!user.emailVerificationToken || user.emailVerificationToken !== hashedCode) {
      throw new AppError(
        "Invalid verification code. Please check the latest 6-digit code sent to your email.",
        400,
        "INVALID_CODE"
      );
    }

    if (!user.emailVerificationExpires || user.emailVerificationExpires.getTime() < Date.now()) {
      throw new AppError(
        "Verification code expired. Please request a new verification code.",
        400,
        "CODE_EXPIRED"
      );
    }

    // Verify & update status in Google Sheets via Google Apps Script
    const sheetResult = await verifyCodeInAppsScript({ email: user.email, code });
    if (!sheetResult.success) {
      if (sheetResult.code === 'INVALID_CODE') {
        throw new AppError(
          "Invalid verification code in verification sheet. Please request a new code.",
          400,
          "INVALID_CODE"
        );
      }
      if (sheetResult.code === 'CODE_EXPIRED') {
        throw new AppError(
          "Verification code expired. Please request a new verification code.",
          400,
          "CODE_EXPIRED"
        );
      }
      if (sheetResult.code === 'UNSUPPORTED_ACTION') {
        // Backward-compatible fallback if older Code.gs deployment is still active
        logVerifiedUserToSheet({ name: user.name, email: user.email }).catch(() => {});
      } else {
        console.warn(`[AppsScriptVerify] Sheet sync note (${sheetResult.code}): ${sheetResult.message}`);
      }
    }

    user.isEmailVerified = true;
    user.set('emailVerificationUsedToken', hashedCode);
    user.set('emailVerificationToken', undefined);
    user.set('emailVerificationExpires', undefined);
    await user.save();

    await autoLinkGuestOrders(user._id, user.email, user.phone);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully!",
      data: { user: toUserResponse(user) },
    });
  }

  // Fallback token-based verification (if ?token= link is used)
  if (!rawToken) {
    throw new AppError("Email and 6-digit verification code are required.", 400, "INVALID_CODE");
  }

  const hashedToken = hashVerificationToken(rawToken);
  const user = await User.findOne({ emailVerificationToken: hashedToken }).select(
    "+emailVerificationToken +emailVerificationExpires +emailVerificationUsedToken"
  );

  if (!user) {
    const usedUser = await User.findOne({ emailVerificationUsedToken: hashedToken }).select(
      "+emailVerificationUsedToken"
    );
    if (usedUser) {
      throw new AppError(
        "Email is already verified. This verification link has already been used.",
        400,
        "ALREADY_VERIFIED"
      );
    }

    throw new AppError("Invalid verification link.", 400, "INVALID_TOKEN");
  }

  if (user.isEmailVerified) {
    throw new AppError("Email is already verified.", 400, "ALREADY_VERIFIED");
  }

  if (!user.emailVerificationExpires || user.emailVerificationExpires.getTime() < Date.now()) {
    throw new AppError(
      "Verification link expired. Please request a new verification email.",
      400,
      "TOKEN_EXPIRED"
    );
  }

  user.isEmailVerified = true;
  user.set('emailVerificationUsedToken', hashedToken);
  user.set('emailVerificationToken', undefined);
  user.set('emailVerificationExpires', undefined);
  await user.save();

  await autoLinkGuestOrders(user._id, user.email, user.phone);

  logVerifiedUserToSheet({ name: user.name, email: user.email }).catch((err) => {
    console.error('Google Sheet verification status update failed:', err?.message || err);
  });

  return res.status(200).json({
    success: true,
    message: "Email verified successfully!",
    data: { user: toUserResponse(user) },
  });
}

// POST /api/auth/resend-verification - Resend 6-digit verification code
export async function resendVerification(req: Request, res: Response) {
  const email = (req.body.email as string).trim().toLowerCase();

  const user = await User.findOne({ email }).select(
    "+emailVerificationToken +emailVerificationExpires +emailVerificationUsedToken"
  );
  if (!user) {
    throw new AppError("No account found with this email address.", 404, "USER_NOT_FOUND");
  }

  if (user.isEmailVerified) {
    throw new AppError(
      "This email address is already verified. Please log in.",
      400,
      "ALREADY_VERIFIED"
    );
  }

  const { code, hashedCode } = generateVerificationCode(user.email);
  user.emailVerificationToken = hashedCode;
  user.emailVerificationExpires = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
  user.set('emailVerificationUsedToken', undefined);
  await user.save();

  const verificationUrl = buildVerificationPageUrl(user.email);
  const emailResult = await sendVerificationEmailViaAppsScript({
    name: user.name,
    email: user.email,
    code,
    verificationUrl,
  });

  if (!emailResult.success) {
    const errorMsg =
      emailResult.code === 'QUOTA_EXCEEDED'
        ? 'Daily verification email quota has been reached. Please try again later.'
        : 'Unable to send verification email right now. Please try again shortly.';
    throw new AppError(errorMsg, 503, emailResult.code || 'EMAIL_DELIVERY_FAILED');
  }

  return res.status(200).json({
    success: true,
    message: `A new 6-digit verification code has been sent to ${user.email}. Please check your inbox.`,
  });
}

// POST /api/auth/login - Log in user
export async function login(req: Request, res: Response) {
  const { emailOrPhone, password } = req.body as LoginDto;
  const normalizedInput = emailOrPhone.trim();

  const dbUser = await User.findOne({
    $or: [{ email: normalizedInput.toLowerCase() }, { phone: normalizedInput }],
  }).select("+password");
  if (!dbUser) {
    throw new AppError("No such user exists", 404);
  }

  const isMatch = await bcrypt.compare(password, dbUser.password);
  if (!isMatch) {
    throw new AppError("Invalid password", 400);
  }

  if (dbUser.isActive === false || dbUser.isAnonymized) {
    throw new AppError("This account has been deactivated", 403);
  }

  // Admin accounts are provisioned internally rather than self-registered,
  // so legacy or seeded admin records must not be locked out by email verification.
  if (!dbUser.isEmailVerified) {
    if (dbUser.role === 'admin') {
      dbUser.isEmailVerified = true;
      await dbUser.save();
    } else {
      throw new AppError(
        "Please verify your email address before logging in.",
        403,
        "EMAIL_NOT_VERIFIED",
        { email: dbUser.email }
      );
    }
  }

  const accessToken = jwt.sign(
    { userId: dbUser._id, email: dbUser.email },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" } as jwt.SignOptions
  );

  return res
    .status(200)
    .cookie("token", accessToken, cookieOptions)
    .json({
      success: true,
      message: "Login successful",
      data: { user: toUserResponse(dbUser), token: accessToken },
    });
}

export async function logout(req: Request, res: Response) {
  res.clearCookie("token", {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite,
  });
  return res.status(200).json({ success: true, message: "Logged out successfully" });
}

// POST /api/auth/forgot-password - Request password reset email
export async function forgotPassword(req: Request, res: Response) {
  const emailRaw = req.body?.email;
  const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError("Please provide a valid email address", 400);
  }

  const user = await User.findOne({ email });
  if (!user || !user.isActive || user.isAnonymized) {
    throw new AppError("User with this email does not exist", 404);
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = hashVerificationToken(resetToken);
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const frontendUrl = (process.env.FRONTEND_URL || 'https://hathkikala-lwdc.vercel.app').replace(/\/+$/, '');
  const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}&email=${encodeURIComponent(user.email)}`;

  await sendPasswordResetEmail(user.email, user.name, resetUrl);

  return res.status(200).json({
    success: true,
    message: `Password reset instructions sent to ${user.email}`,
  });
}

// POST /api/auth/google - Authenticate using Google OAuth ID token
export async function googleLogin(req: Request, res: Response) {
  const { idToken, credential } = req.body;
  const token = typeof (idToken || credential) === 'string' ? (idToken || credential).trim() : '';

  if (!token) {
    throw new AppError("Google token is required", 400);
  }

  // Verify ID token via Google TokenInfo API
  const googleRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
  if (!googleRes.ok) {
    throw new AppError("Invalid or expired Google token", 400);
  }

  const payload = (await googleRes.json()) as {
    email?: string;
    email_verified?: string | boolean;
    name?: string;
    sub?: string;
    aud?: string;
  };
  const expectedAud = process.env.GOOGLE_CLIENT_ID?.trim();
  if (expectedAud && payload.aud && payload.aud !== expectedAud) {
    throw new AppError("Google token audience mismatch", 401);
  }
  if (payload.email_verified === false || payload.email_verified === 'false') {
    throw new AppError("Google account email is not verified", 400);
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const { name } = payload;

  if (!email) {
    throw new AppError("Unable to retrieve email from Google Account", 400);
  }

  let dbUser = await User.findOne({ email });
  if (!dbUser) {
    // Create new account for Google user (leave phone undefined so sparse unique index avoids collisions)
    const randomPassword = crypto.randomBytes(16).toString('hex');
    const hashedPassword = await bcrypt.hash(randomPassword, 10);
    const userDisplayName: string = (name && typeof name === 'string') ? name : (email.split('@')[0] || 'Customer');

    const createdUser = await User.create({
      name: userDisplayName,
      email,
      password: hashedPassword,
      isEmailVerified: true,
      role: 'customer' as const,
    });

    dbUser = createdUser;

    sendWelcomeEmail(createdUser.email, createdUser.name).catch((err) =>
      console.error('Welcome email error:', err)
    );
  } else {
    if (dbUser.isActive === false || dbUser.isAnonymized) {
      throw new AppError("This account has been deactivated", 403);
    }
    if (!dbUser.isEmailVerified) {
      dbUser.isEmailVerified = true;
      await dbUser.save();
    }
  }

  // Auto-link past guest orders matching Google user's verified email (or real phone if set)
  await autoLinkGuestOrders(dbUser._id, dbUser.email, dbUser.phone);

  const accessToken = jwt.sign(
    { userId: dbUser._id, email: dbUser.email },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" } as jwt.SignOptions
  );

  return res
    .status(200)
    .cookie("token", accessToken, cookieOptions)
    .json({
      success: true,
      message: "Google login successful! Welcome to Hath Ki Kala!",
      data: { user: toUserResponse(dbUser), token: accessToken },
    });
}