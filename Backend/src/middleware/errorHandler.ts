import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!(err instanceof AppError) || err.statusCode >= 500) {
    console.error(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.meta ? err.meta : {}),
    });
  }

  // Handle Multer upload errors
  if (err?.name === 'MulterError') {
    return res.status(400).json({ message: err.message || 'File upload error' });
  }

  // Handle Mongoose invalid ObjectId CastError
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: `Invalid ${err.path || 'identifier'} format` });
  }

  // Handle Mongoose schema ValidationError
  if (err?.name === 'ValidationError' && err?.errors) {
    const messages = Object.values(err.errors)
      .map((e: any) => e?.message)
      .filter(Boolean);
    return res.status(400).json({ message: messages.join(', ') || 'Validation failed' });
  }

  // Handle Mongo duplicate key error
  if (err?.code === 11000) {
    const field =
      err.keyValue && typeof err.keyValue === 'object'
        ? Object.keys(err.keyValue)[0] || 'field'
        : 'field';
    return res.status(400).json({ message: `${field} already in use` });
  }

  // Fallback for unexpected errors
  res.status(500).json({ message: 'Internal server error' });
};