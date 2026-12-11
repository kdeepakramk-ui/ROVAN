import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'jit-campus-suite-dev-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '12h',
  dataStore: (process.env.DATA_STORE ?? 'memory') as 'memory' | 'prisma',
  portalUrl: process.env.ROVAN_PORTAL_URL ?? 'https://jitsriperumbudur.org/studentlogin/',
  portalAuthMode: (process.env.PORTAL_AUTH_MODE ??
    (process.env.NODE_ENV === 'test' ? 'local' : 'live')) as 'live' | 'local',
  corsOrigins: (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:8081,https://www.jeppiaarinstitute.org,https://jeppiaarinstitute.org,https://www.jitsriperumbudur.org,https://jitsriperumbudur.org'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
