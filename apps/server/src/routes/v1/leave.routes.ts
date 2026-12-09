import { Router } from 'express';
import { CreateLeaveRequestSchema, ReviewLeaveRequestSchema } from '@jit-campus/shared';
import { authenticateJWT, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { LeaveService } from '../../services/leave.service';

export function createLeaveRouter(leaveService: LeaveService): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/', async (req, res, next) => {
    try {
      const leaves = await leaveService.listLeavesForUser(req.user!);
      res.json({
        success: true,
        data: leaves,
        meta: { timestamp: new Date().toISOString(), total: leaves.length },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    requireRole('STUDENT', 'FACULTY'),
    validateBody(CreateLeaveRequestSchema),
    async (req, res, next) => {
      try {
        const created = await leaveService.applyLeave(req.user!, req.body);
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

  router.patch(
    '/:id/review',
    requireRole('HOD', 'ADMIN'),
    validateBody(ReviewLeaveRequestSchema),
    async (req, res, next) => {
      try {
        const updated = await leaveService.reviewLeave(req.user!, req.params.id!, req.body);
        res.json({
          success: true,
          data: updated,
          meta: { timestamp: new Date().toISOString() },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
