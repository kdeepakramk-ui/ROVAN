import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';

export interface LoginRateLimitOptions {
  windowMs?: number;
  maxAttempts?: number;
}

interface AttemptBucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding/fixed-window rate limiter for POST /api/v1/auth/login
 * keyed by client IP + normalized Roll No to prevent brute-force / upstream portal lockouts.
 */
export function createLoginRateLimiter(options: LoginRateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 15 * 60 * 1000;
  const maxAttempts = options.maxAttempts ?? 10;
  const buckets = new Map<string, AttemptBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const rawRoll =
      typeof req.body?.rollNumber === 'string'
        ? req.body.rollNumber.trim().toUpperCase()
        : '';
    const key = `${rawIp}:${rawRoll || 'anon'}`;

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      next(
        new AppError(
          429,
          'TOO_MANY_REQUESTS',
          `Too many login attempts. Please retry after ${retryAfterSec}s.`
        )
      );
      return;
    }

    existing.count += 1;
    next();
  };
}
