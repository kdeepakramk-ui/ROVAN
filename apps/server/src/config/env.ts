import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const DEV_DEFAULT_JWT_SECRET = 'jit-campus-suite-dev-secret-change-in-prod';
const nodeEnv = process.env.NODE_ENV ?? 'development';
const jwtSecret = process.env.JWT_SECRET ?? DEV_DEFAULT_JWT_SECRET;

if (
  nodeEnv === 'production' &&
  (!process.env.JWT_SECRET || jwtSecret === DEV_DEFAULT_JWT_SECRET)
) {
  throw new Error(
    'FATAL: JWT_SECRET environment variable must be set to a strong unique secret in production.'
  );
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT ?? 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  dataStore: (process.env.DATA_STORE ?? 'memory') as 'memory' | 'prisma',
  dataDir:
    process.env.JIT_DATA_DIR ?? path.join(os.homedir(), '.jit-campus-suite', 'data'),
  portalUrl: process.env.ROVAN_PORTAL_URL ?? 'https://jitsriperumbudur.org/studentlogin/',
  portalAuthMode: (process.env.PORTAL_AUTH_MODE ??
    (nodeEnv === 'test' ? 'local' : 'live')) as 'live' | 'local',
  corsOrigins: (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:8081,https://www.jeppiaarinstitute.org,https://jeppiaarinstitute.org,https://www.jitsriperumbudur.org,https://jitsriperumbudur.org'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
