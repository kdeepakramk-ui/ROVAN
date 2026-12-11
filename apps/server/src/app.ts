import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { ICollegeDataAdapter, LivePortalBridgeAdapter } from './adapters/CollegeDataAdapter';
import { RovanPortalClient } from './adapters/RovanPortalClient';
import { env } from './config/env';
import { errorHandler } from './middleware/error.middleware';
import { createRepositories, RepositoryContainer } from './repositories';
import { createV1Router } from './routes/v1';

export interface AppDependencies {
  repos?: RepositoryContainer;
  collegeAdapter?: ICollegeDataAdapter;
  portalAuthMode?: 'live' | 'local';
  portalClient?: RovanPortalClient;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();
  const repos = deps.repos ?? createRepositories();
  const collegeAdapter =
    deps.collegeAdapter ??
    new LivePortalBridgeAdapter(async (userId) => {
      const stored = await repos.users.findById(userId);
      if (!stored) return null;
      const { passwordHash: _pw, ...user } = stored;
      return user;
    });

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin) || env.nodeEnv !== 'production') {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} blocked by CORS`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api/v1',
    createV1Router(repos, collegeAdapter, {
      portalAuthMode: deps.portalAuthMode,
      portalClient: deps.portalClient,
    })
  );

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Requested endpoint not found',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  });

  app.use(errorHandler);

  return app;
}
