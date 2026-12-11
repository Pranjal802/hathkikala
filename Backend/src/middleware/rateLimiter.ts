import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyGenerator: (req: Request) => string;
}

export function createRateLimiter({
  windowMs,
  maxRequests,
  message,
  keyGenerator,
}: RateLimiterOptions) {
  const store = new Map<string, RateLimitEntry>();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }, Math.min(windowMs, 5 * 60 * 1000));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = keyGenerator(req);
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      return next(new AppError(message, 429, 'RATE_LIMITED', { retryAfterSeconds }));
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - existing.count)));
    return next();
  };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() || req.ip || 'unknown';
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export const signupRateLimiter = createRateLimiter({
  windowMs: parseInt(process.env.RATE_LIMIT_SIGNUP_WINDOW_MS || String(15 * 60 * 1000), 10),
  maxRequests: parseInt(process.env.RATE_LIMIT_SIGNUP_MAX || '10', 10),
  message: 'Too many signup attempts. Please wait a few minutes before trying again.',
  keyGenerator: (req) => `signup:${getClientIp(req)}`,
});

export const resendVerificationRateLimiter = createRateLimiter({
  windowMs: parseInt(process.env.RATE_LIMIT_RESEND_WINDOW_MS || String(15 * 60 * 1000), 10),
  maxRequests: parseInt(process.env.RATE_LIMIT_RESEND_MAX || '3', 10),
  message: 'Too many verification email requests. Please wait before requesting another email.',
  keyGenerator: (req) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'no-email';
    return `resend:${getClientIp(req)}:${rawEmail}`;
  },
});

export const verifyCodeRateLimiter = createRateLimiter({
  windowMs: parseInt(process.env.RATE_LIMIT_VERIFY_WINDOW_MS || String(15 * 60 * 1000), 10),
  maxRequests: parseInt(process.env.RATE_LIMIT_VERIFY_MAX || '10', 10),
  message: 'Too many verification attempts. Please wait a few minutes and try again.',
  keyGenerator: (req) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'no-email';
    return `verify:${getClientIp(req)}:${rawEmail}`;
  },
});

