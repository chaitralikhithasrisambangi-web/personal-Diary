import '../config/env.js';
import { disconnectPrisma, prisma } from '../lib/prisma.js';
import { initializeMasterAdmin } from '../services/initAdmin.js';

async function main() {
  await prisma.$connect();
  try {
    await prisma.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  } catch {
    // ignore
  }
  const result = await initializeMasterAdmin();
  console.log(JSON.stringify({ ok: true, created: result.created }));
}

main()
  .catch((err) => {
    console.error('Init failed:', err);
    process.exit(1);
  })
  .finally(() => disconnectPrisma());
