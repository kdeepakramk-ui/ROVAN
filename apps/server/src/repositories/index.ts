import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { RepositoryContainer } from './interfaces';
import { createMemoryRepositories } from './memory/MemoryRepositories';
import { createPrismaRepositories } from './prisma/PrismaRepositories';

export * from './interfaces';

export function createRepositories(mode: 'memory' | 'prisma' = env.dataStore): RepositoryContainer {
  if (mode === 'prisma') {
    const prisma = new PrismaClient();
    return createPrismaRepositories(prisma);
  }
  return createMemoryRepositories();
}
