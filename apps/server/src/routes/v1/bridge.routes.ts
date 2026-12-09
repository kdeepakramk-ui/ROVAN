import { Request, Router } from 'express';
import { ICollegeDataAdapter } from '../../adapters/CollegeDataAdapter';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { AppError } from '../../utils/errors';

function resolveTargetUserId(req: Request): string {
  const requestedUserId =
    typeof req.query.userId === 'string' && req.query.userId.trim()
      ? req.query.userId.trim()
      : req.user!.id;

  if (requestedUserId !== req.user!.id && req.user!.role === 'STUDENT') {
    throw new AppError(403, 'FORBIDDEN', 'Students cannot query another student bridge record');
  }

  return requestedUserId;
}

export function createBridgeRouter(adapter: ICollegeDataAdapter): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/attendance', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const data = await adapter.getAttendance(userId);
      res.json({
        success: true,
        data,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/cia', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const data = await adapter.getCIAPerformance(userId);
      res.json({
        success: true,
        data,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/sea', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const data = await adapter.getSEAPerformance(userId);
      res.json({
        success: true,
        data,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/exam-applications', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const data = await adapter.getExamApplications(userId);
      res.json({
        success: true,
        data,
        meta: { timestamp: new Date().toISOString(), total: data.length },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profile', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const data = await adapter.getStudentProfile(userId);
      res.json({
        success: true,
        data,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
