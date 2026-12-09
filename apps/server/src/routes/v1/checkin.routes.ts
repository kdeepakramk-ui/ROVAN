import { Router } from 'express';
import { GeoCheckInRequestSchema } from '@jit-campus/shared';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { CheckInService } from '../../services/checkin.service';

export function createCheckInRouter(checkInService: CheckInService): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/', async (req, res, next) => {
    try {
      const records = await checkInService.listCheckIns(req.user!);
      res.json({
        success: true,
        data: records,
        meta: { timestamp: new Date().toISOString(), total: records.length },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validateBody(GeoCheckInRequestSchema), async (req, res, next) => {
    try {
      const record = await checkInService.checkIn(req.user!, req.body);
      res.status(201).json({
        success: true,
        data: record,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
