import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma, prisma } from './lib/prisma.js';
import { initializeMasterAdmin } from './services/initAdmin.js';

async function start() {
  await prisma.$connect();

  // Enable foreign key constraints and WAL mode for SQLite reliability
  try {
    await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  } catch {
    // Ignore if pragma already active
  }

  await initializeMasterAdmin();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Lytra's Diary server running at http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
