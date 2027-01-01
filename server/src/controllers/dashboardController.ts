import type { Request, Response } from 'express';
import { getMonthNames, getTodayLocalDateStr, isValidDateStr } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { getDailyPrompt } from '../services/dailyPrompts.js';

export async function getDashboard(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const queryDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const todayStr = isValidDateStr(queryDate) ? queryDate : getTodayLocalDateStr();
  const [year, month] = todayStr.split('-').map(Number);

  const [
    recentEntries,
    recentMemories,
    pendingDreams,
    completedDreams,
    totalEntries,
    totalPhotos,
    totalMemories,
    thisMonthEntries,
    thisMonthMemories,
    settings,
  ] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { ownerId },
      include: {
        wellness: { select: { exercised: true, howWasMyDay: true } },
        adventure: { select: { wentOutside: true, destination: true } },
        lifeJournal: { select: { dearDiary: true, happyMoments: true, collegeAttendance: true } },
        learning: { select: { learnedNew: true, title: true, category: true } },
      },
      orderBy: { entryDate: 'desc' },
      take: 5,
    }),
    prisma.scrapbookMemory.findMany({
      where: { ownerId },
      include: {
        album: { select: { id: true, name: true } },
        photos: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      orderBy: [{ memoryDate: 'desc' }, { createdAt: 'desc' }],
      take: 6,
    }),
    prisma.dream.findMany({
      where: { ownerId, completed: false },
      orderBy: [{ targetDate: 'asc' }, { createdAt: 'desc' }],
      take: 6,
    }),
    prisma.dream.findMany({
      where: { ownerId, completed: true },
      orderBy: { completedAt: 'desc' },
      take: 6,
    }),
    prisma.dailyEntry.count({ where: { ownerId } }),
    prisma.scrapbookPhoto.count({ where: { memory: { ownerId } } }),
    prisma.scrapbookMemory.count({ where: { ownerId } }),
    prisma.dailyEntry.count({ where: { ownerId, year, month } }),
    prisma.scrapbookMemory.count({ where: { ownerId, year, month } }),
    prisma.appSettings.findUnique({ where: { userId: ownerId } }),
  ]);

  const [allPendingCount, allCompletedCount] = await Promise.all([
    prisma.dream.count({ where: { ownerId, completed: false } }),
    prisma.dream.count({ where: { ownerId, completed: true } }),
  ]);

  const monthNames = getMonthNames();

  res.json({
    today: todayStr,
    greetingName: req.user!.displayName || 'Lytra',
    dailyPrompt: getDailyPrompt(todayStr),
    monthLabel: `${monthNames[month - 1]} ${year}`,
    stats: {
      totalEntries,
      totalPhotos,
      totalMemories,
      pendingDreamsCount: allPendingCount,
      completedDreamsCount: allCompletedCount,
      thisMonthEntries,
      thisMonthMemories,
    },
    recentEntries,
    recentMemories,
    pendingDreams,
    completedDreams,
    settings,
  });
}
