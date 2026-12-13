import { Request, Router } from 'express';
import { z } from 'zod';
import { ICollegeDataAdapter } from '../../adapters/CollegeDataAdapter';
import { authenticateJWT } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { IUserRepository } from '../../repositories';
import { PortalSyncService } from '../../services/portalSync.service';
import { AppError } from '../../utils/errors';

const SyncSettingsPatchSchema = z.object({
  autoSyncEnabled: z.boolean().optional(),
  syncHour: z.number().int().min(0).max(23).optional(),
  syncMinute: z.number().int().min(0).max(59).optional(),
});

const RefreshPortalSchema = z.object({
  password: z.string().min(1).optional(),
});

async function resolveTargetUserId(req: Request, userRepo?: IUserRepository): Promise<string> {
  const requestedUserId =
    typeof req.query.userId === 'string' && req.query.userId.trim()
      ? req.query.userId.trim()
      : req.user!.id;

  if (requestedUserId === req.user!.id) {
    return requestedUserId;
  }

  if (req.user!.role === 'STUDENT') {
    throw new AppError(403, 'FORBIDDEN', 'Students cannot query another student bridge record');
  }

  if (req.user!.role === 'FACULTY' || req.user!.role === 'HOD') {
    const targetUser = userRepo ? await userRepo.findById(requestedUserId) : null;
    if (!targetUser) {
      throw new AppError(404, 'NOT_FOUND', 'Requested student record was not found');
    }
    if (!req.user!.department || targetUser.department !== req.user!.department) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cross-department student portal queries are not permitted'
      );
    }
  }

  return requestedUserId;
}

export function createBridgeRouter(
  adapter: ICollegeDataAdapter,
  userRepo?: IUserRepository,
  portalSyncService?: PortalSyncService
): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/attendance', async (req, res, next) => {
    try {
      const userId = await resolveTargetUserId(req, userRepo);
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
      const userId = await resolveTargetUserId(req, userRepo);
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
      const userId = await resolveTargetUserId(req, userRepo);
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
      const userId = await resolveTargetUserId(req, userRepo);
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
      const userId = await resolveTargetUserId(req, userRepo);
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
      const userId = await resolveTargetUserId(req, userRepo);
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

  router.post('/sync', (_req, _res, next) => {
    next(
      new AppError(
        403,
        'CLIENT_SYNC_DISABLED',
        'Direct client payload sync is disabled for security. Data auto-syncs daily at 09:00 AM or via Settings -> Sync Now.'
      )
    );
  });

  router.get('/sync-settings', (req, res, next) => {
    try {
      if (!portalSyncService) {
        throw new AppError(501, 'SYNC_NOT_SUPPORTED', 'Portal sync service unavailable');
      }
      res.json({
        success: true,
        data: portalSyncService.getSyncSettings(req.user!.id),
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/sync-settings', validateBody(SyncSettingsPatchSchema), (req, res, next) => {
    try {
      if (!portalSyncService) {
        throw new AppError(501, 'SYNC_NOT_SUPPORTED', 'Portal sync service unavailable');
      }
      const updated = portalSyncService.updateSyncSettings(req.user!.id, req.body);
      res.json({
        success: true,
        data: updated,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/refresh', validateBody(RefreshPortalSchema), async (req, res, next) => {
    try {
      if (!portalSyncService) {
        throw new AppError(501, 'SYNC_NOT_SUPPORTED', 'Portal sync service unavailable');
      }
      const user = (userRepo ? await userRepo.findById(req.user!.id) : null) ?? req.user!;
      const result = await portalSyncService.refreshUser(user, {
        password: req.body.password,
        isScheduled: false,
      });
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
