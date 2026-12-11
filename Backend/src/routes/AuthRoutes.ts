import { Router } from 'express';
import {
  signup,
  login,
  logout,
  verifyEmail,
  resendVerification,
  forgotPassword,
  googleLogin,
} from '../controllers/AuthControllers.js';
import { validate } from '../middleware/validate.js';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  resendVerificationSchema,
} from '../dtos/AuthDtos.js';
import {
  signupRateLimiter,
  resendVerificationRateLimiter,
  verifyCodeRateLimiter,
} from '../middleware/rateLimiter.js';

const router = Router();

// Public routes
router.post('/register', signupRateLimiter, validate(registerSchema), signup);
router.post('/google', googleLogin);
router.get('/verify-email', verifyCodeRateLimiter, verifyEmail);
router.post('/verify-email', verifyCodeRateLimiter, validate(verifyEmailSchema), verifyEmail);
router.post('/resend-verification', resendVerificationRateLimiter, validate(resendVerificationSchema), resendVerification);
router.post('/login', validate(loginSchema), login);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);

export default router;