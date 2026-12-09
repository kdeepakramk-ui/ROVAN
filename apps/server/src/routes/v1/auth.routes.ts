import { Router } from 'express';
import { LoginRequestSchema, RegisterRequestSchema } from '@jit-campus/shared';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AuthService } from '../../services/auth.service';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post('/register', validateBody(RegisterRequestSchema), async (req, res, next) => {
    try {
      const result = await authService.register(req.body);
      res.status(201).json({
        success: true,
        data: result,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', validateBody(LoginRequestSchema), async (req, res, next) => {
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

  router.get('/me', authenticateJWT, (req, res) => {
    res.json({
      success: true,
      data: req.user,
      meta: { timestamp: new Date().toISOString() },
    });
  });

  return router;
}
