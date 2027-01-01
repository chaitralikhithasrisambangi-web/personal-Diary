import { prisma, disconnectPrisma } from '../lib/prisma.js';

const SETUP_SENTINEL = '!SETUP_REQUIRED!';

async function main() {
  const owners = await prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  if (owners.length === 0) {
    console.error('No owner record found. Start the server once to initialize Lytra\'s Diary.');
    process.exit(1);
  }

  const owner = owners[0];
  if (owners.length > 1) {
    const extraIds = owners.slice(1).map((o) => o.id);
    await prisma.user.deleteMany({ where: { id: { in: extraIds } } });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: owner.id },
      data: {
        role: 'OWNER',
        passwordHash: SETUP_SENTINEL,
        mustChangePassword: true,
        passwordChangedAt: null,
      },
    }),
    prisma.session.deleteMany({ where: { userId: owner.id } }),
  ]);

  console.log("Lytra's Diary — old passcode cleared. Open the website to create your new passcode.");
  console.log('All existing diary entries, dreams, albums, and photos were preserved.');
}

main()
  .catch((err) => {
    console.error('Passcode reset failed:', err);
    process.exit(1);
  })
  .finally(() => disconnectPrisma());
