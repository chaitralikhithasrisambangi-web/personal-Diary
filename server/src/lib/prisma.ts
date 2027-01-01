import { PrismaClient } from '@prisma/client';
import '../config/env.js';

declare global {
  // eslint-disable-next-line no-var
  var __lytraPrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__lytraPrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__lytraPrisma = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
