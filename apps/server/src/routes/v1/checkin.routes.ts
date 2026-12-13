import { Router } from 'express';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { CheckInService } from '../../services/checkin.service';
import { AppError } from '../../utils/errors';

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

  router.post('/', (_req, _res, next) => {
    next(
      new AppError(
        403,
        'MANUAL_CHECKIN_DISABLED',
        'Manual attendance check-in/checkout is disabled. Attendance is synced directly from JIT ROVAN.'
      )
    );
  });

  return router;
}
