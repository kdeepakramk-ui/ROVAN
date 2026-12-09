import { Router } from 'express';
import { LoginRequestSchema } from '@jit-campus/shared';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AuthService } from '../../services/auth.service';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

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

  router.get('/demo-accounts', async (_req, res, next) => {
    try {
      const accounts = await authService.getDemoAccounts();
      res.json({
        success: true,
        data: accounts,
        meta: { timestamp: new Date().toISOString(), total: accounts.length },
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
