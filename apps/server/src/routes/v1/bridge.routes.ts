import { Request, Router } from 'express';
import { PortalSyncPayloadSchema } from '@jit-campus/shared';
import { ICollegeDataAdapter } from '../../adapters/CollegeDataAdapter';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { IUserRepository } from '../../repositories';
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

export function createBridgeRouter(
  adapter: ICollegeDataAdapter,
  userRepo?: IUserRepository
): Router {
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

  router.get('/all-values', async (req, res, next) => {
    try {
      const userId = resolveTargetUserId(req);
      const [profile, attendance, cia, sea, examApplications, circulars] = await Promise.all([
        adapter.getStudentProfile(userId),
        adapter.getAttendance(userId),
        adapter.getCIAPerformance(userId),
        adapter.getSEAPerformance(userId),
        adapter.getExamApplications(userId),
        adapter.getPortalCirculars ? adapter.getPortalCirculars(userId) : Promise.resolve([]),
      ]);
      res.json({
        success: true,
        data: {
          user: req.user,
          profile,
          attendance,
          cia,
          sea,
          examApplications,
          circulars,
        },
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sync', validateBody(PortalSyncPayloadSchema), async (req, res, next) => {
    try {
      if (!adapter.syncFromPortal) {
        throw new AppError(
          501,
          'SYNC_NOT_SUPPORTED',
          'Active college adapter does not support client-side portal sync'
        );
      }
      const result = await adapter.syncFromPortal(req.user!, req.body);
      if (userRepo && req.body.profile) {
        const p = req.body.profile;
        await userRepo.updateProfileMeta(req.user!.id, {
          ...(p.fullName ? { name: p.fullName } : {}),
          ...(p.department ? { department: p.department } : {}),
          ...(p.registerNumber ? { registerNumber: p.registerNumber } : {}),
          ...(p.officialEmail ? { email: p.officialEmail } : {}),
        });
      }
      res.json({
        success: true,
        data: result,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
