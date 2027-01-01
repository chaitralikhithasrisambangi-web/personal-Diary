import { prisma } from '../lib/prisma.js';

const SETUP_SENTINEL = '!SETUP_REQUIRED!';

export interface InitOwnerResult {
  created: boolean;
  needsSetup: boolean;
}

export async function initializeOwner(): Promise<InitOwnerResult> {
  const existingOwner = await prisma.user.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { id: true, role: true, mustChangePassword: true, passwordHash: true },
  });

  if (existingOwner) {
    if (existingOwner.role !== 'OWNER') {
      await prisma.user.update({
        where: { id: existingOwner.id },
        data: { role: 'OWNER' },
      });
    }
    await prisma.appSettings.upsert({
      where: { userId: existingOwner.id },
      update: {},
      create: { userId: existingOwner.id },
    });
    const needsSetup =
      existingOwner.mustChangePassword ||
      existingOwner.passwordHash === SETUP_SENTINEL ||
      !existingOwner.passwordHash;
    return { created: false, needsSetup };
  }

  await prisma.user.create({
    data: {
      email: 'owner@lytras-diary.local',
      displayName: 'Lytra',
      passwordHash: SETUP_SENTINEL,
      role: 'OWNER',
      mustChangePassword: true,
      settings: {
        create: {
          themeVariant: 'vintage-mocha',
          fontScale: 'comfortable',
          autosaveEnabled: true,
          autosaveIntervalSec: 3,
          defaultYear: 2027,
          showDailyPrompt: true,
          showFloralAccents: true,
          journalTitle: "Lytra's Diary",
          journalTagline: 'My days, my dreams, my memories.',
        },
      },
    },
  });

  console.log("Lytra's Diary — Owner profile ready for first-time passcode setup.");
  return { created: true, needsSetup: true };
}

export const initializeMasterAdmin = initializeOwner;
