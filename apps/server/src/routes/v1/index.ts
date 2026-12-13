import { Router } from 'express';
import { ICollegeDataAdapter } from '../../adapters/CollegeDataAdapter';
import { RovanPortalClient } from '../../adapters/RovanPortalClient';
import { LoginRateLimitOptions } from '../../middleware/rateLimit.middleware';
import { RepositoryContainer } from '../../repositories';
import { AuthService } from '../../services/auth.service';
import { CheckInService } from '../../services/checkin.service';
import { CircularService } from '../../services/circular.service';
import { HelpDeskService } from '../../services/helpdesk.service';
import { LeaveService } from '../../services/leave.service';
import { PortalSyncService } from '../../services/portalSync.service';
import { createAuthRouter } from './auth.routes';
import { createBridgeRouter } from './bridge.routes';
import { createCheckInRouter } from './checkin.routes';
import { createCircularsRouter } from './circulars.routes';
import { createHelpDeskRouter } from './helpdesk.routes';
import { createLeaveRouter } from './leave.routes';

export interface V1RouterOptions {
  portalAuthMode?: 'live' | 'local';
  portalClient?: RovanPortalClient;
  portalSyncService?: PortalSyncService;
  loginRateLimit?: LoginRateLimitOptions;
}

export function createV1Router(
  repos: RepositoryContainer,
  collegeAdapter: ICollegeDataAdapter,
  options: V1RouterOptions = {}
): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'jit-campus-suite-server',
        status: 'ok',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  });

  router.use(
    '/auth',
    createAuthRouter(
      new AuthService(repos.users, {
        portalAuthMode: options.portalAuthMode,
        portalClient: options.portalClient,
        collegeAdapter,
        portalSyncService: options.portalSyncService,
      }),
      repos.users,
      options.loginRateLimit
    )
  );
  router.use('/leaves', createLeaveRouter(new LeaveService(repos.leaves)));
  router.use('/checkins', createCheckInRouter(new CheckInService(repos.checkIns)));
  router.use('/helpdesk', createHelpDeskRouter(new HelpDeskService(repos.helpDesk)));
  router.use(
    '/circulars',
    createCircularsRouter(new CircularService(repos.circulars), collegeAdapter)
  );
  router.use('/bridge', createBridgeRouter(collegeAdapter, repos.users, options.portalSyncService));

  return router;
}
