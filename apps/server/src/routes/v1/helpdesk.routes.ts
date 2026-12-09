import { Router } from 'express';
import {
  AddTicketCommentSchema,
  CreateTicketSchema,
  TicketStatusSchema,
  UpdateTicketStatusSchema,
} from '@jit-campus/shared';
import { authenticateJWT, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { HelpDeskService } from '../../services/helpdesk.service';

export function createHelpDeskRouter(helpDeskService: HelpDeskService): Router {
  const router = Router();

  router.use(authenticateJWT);

  router.get('/', async (req, res, next) => {
    try {
      const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status = rawStatus ? TicketStatusSchema.parse(rawStatus) : undefined;
      const tickets = await helpDeskService.listTickets(req.user!, status);
      res.json({
        success: true,
        data: tickets,
        meta: { timestamp: new Date().toISOString(), total: tickets.length },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const ticket = await helpDeskService.getTicket(req.user!, req.params.id!);
      res.json({
        success: true,
        data: ticket,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validateBody(CreateTicketSchema), async (req, res, next) => {
    try {
      const created = await helpDeskService.createTicket(req.user!, req.body);
      res.status(201).json({
        success: true,
        data: created,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id/status',
    requireRole('FACULTY', 'HOD', 'ADMIN'),
    validateBody(UpdateTicketStatusSchema),
    async (req, res, next) => {
      try {
        const updated = await helpDeskService.updateStatus(req.user!, req.params.id!, req.body);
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

  router.post('/:id/comments', validateBody(AddTicketCommentSchema), async (req, res, next) => {
    try {
      const comment = await helpDeskService.addComment(req.user!, req.params.id!, req.body);
      res.status(201).json({
        success: true,
        data: comment,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
