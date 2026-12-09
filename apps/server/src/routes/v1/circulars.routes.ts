import { Router } from 'express';
import { CreateCircularSchema } from '@jit-campus/shared';
import { authenticateJWT, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { CircularService } from '../../services/circular.service';

export function createCircularsRouter(circularService: CircularService): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/', async (req, res, next) => {
    try {
      const department = typeof req.query.department === 'string' ? req.query.department : undefined;
      const circulars = await circularService.listCirculars(department);
      res.json({
        success: true,
        data: circulars,
        meta: { timestamp: new Date().toISOString(), total: circulars.length },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    requireRole('HOD', 'ADMIN'),
    validateBody(CreateCircularSchema),
    async (req, res, next) => {
      try {
        const created = await circularService.publishCircular(req.user!, req.body);
        res.status(201).json({
          success: true,
          data: created,
          meta: { timestamp: new Date().toISOString() },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
