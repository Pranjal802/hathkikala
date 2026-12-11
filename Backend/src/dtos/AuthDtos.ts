import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, { message: "Name is required" }).optional(),
  username: z.string().trim().optional(),
  email: z.string().trim().toLowerCase().email({ message: "Please provide a valid email address" }),
  phone: z.string().trim().min(7, { message: "Phone number must be at least 7 digits" }).optional().or(z.literal('')),
  password: z.string().min(6, { message: "Password must be at least 6 characters long" }),
});

export type RegisterDto = z.infer<typeof registerSchema>;

export const verifyEmailSchema = z
  .object({
    email: z.string().trim().toLowerCase().email({ message: "Please provide a valid email address" }).optional(),
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, { message: "Please enter a valid 6-digit verification code" })
      .optional(),
    token: z.string().trim().min(1, { message: "Verification token is required" }).optional(),
  })
  .refine((data) => Boolean((data.email && data.code) || data.token), {
    message: "Email and 6-digit verification code are required",
  });

export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: "Please provide a valid email address" }),
});

export type ResendVerificationDto = z.infer<typeof resendVerificationSchema>;

export const loginSchema = z.object({
  emailOrPhone: z.string().trim().min(1, { message: "Email or phone is required" }),
  password: z.string().min(1, { message: "Password is required" }),
});

export type LoginDto = z.infer<typeof loginSchema>;

// Response DTO — shape of user data sent back to client
export interface UserResponseDto {
  id: string;
  name?: string;
  email: string;
  phone: string;
  role: string;
  isEmailVerified: boolean;
  addresses?: any[];
}