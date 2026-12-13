import { Router } from 'express';
import { LoginRequestSchema } from '@jit-campus/shared';
import { authenticateJWT } from '../../middleware/auth.middleware';
import {
  createLoginRateLimiter,
  LoginRateLimitOptions,
} from '../../middleware/rateLimit.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { IUserRepository } from '../../repositories';
import { AuthService } from '../../services/auth.service';
import { AppError } from '../../utils/errors';

export function createAuthRouter(
  authService: AuthService,
  userRepo?: IUserRepository,
  rateLimitOptions?: LoginRateLimitOptions
): Router {
  const router = Router();
  const loginLimiter = createLoginRateLimiter(rateLimitOptions);

  router.post(
    '/login',
    loginLimiter,
    validateBody(LoginRequestSchema),
    async (req, res, next) => {
    try {
      const result = await authService.login(req.body);
      res.json({
        success: true,
        data: result,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authenticateJWT, async (req, res, next) => {
    try {
      if (userRepo) {
        const stored = await userRepo.findById(req.user!.id);
        if (!stored) {
          throw new AppError(
            401,
            'SESSION_EXPIRED',
            'Session expired or not synced. Please sign in again.'
          );
        }
        res.json({
          success: true,
          data: stored,
          meta: { timestamp: new Date().toISOString() },
        });
        return;
      }

      res.json({
        success: true,
        data: req.user,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
