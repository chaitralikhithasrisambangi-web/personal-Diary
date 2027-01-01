import type { Request, Response } from 'express';
import { getTodayLocalDateStr, isValidDateStr, parseDateStr } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export async function getCalendarMonth(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const today = parseDateStr(getTodayLocalDateStr());
  const year = Number(req.query.year || today.year);
  const month = Number(req.query.month || today.month);

  if (!Number.isInteger(year) || year < 1900 || year > 2200 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError(400, 'Invalid year or month parameter.', 'INVALID_DATE');
  }

  const [entries, memories] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { ownerId, year, month },
      select: {
        id: true,
        entryDate: true,
        wellness: { select: { exercised: true, howWasMyDay: true } },
        adventure: { select: { wentOutside: true, destination: true } },
        lifeJournal: { select: { dearDiary: true, collegeAttendance: true } },
        learning: { select: { learnedNew: true, title: true } },
      },
    }),
    prisma.scrapbookMemory.findMany({
      where: { ownerId, year, month },
      select: {
        id: true,
        title: true,
        memoryDate: true,
        _count: { select: { photos: true } },
      },
    }),
  ]);

  const daysMap: Record<
    string,
    {
      date: string;
      hasDiary: boolean;
      hasPhotos: boolean;
      photoCount: number;
      memoryCount: number;
      summary: {
        exercised: boolean;
        wentOutside: boolean;
        learnedNew: boolean;
        hasDearDiary: boolean;
      } | null;
    }
  > = {};

  for (const e of entries) {
    daysMap[e.entryDate] = {
      date: e.entryDate,
      hasDiary: true,
      hasPhotos: false,
      photoCount: 0,
      memoryCount: 0,
      summary: {
        exercised: Boolean(e.wellness?.exercised),
        wentOutside: Boolean(e.adventure?.wentOutside),
        learnedNew: Boolean(e.learning?.learnedNew),
        hasDearDiary: Boolean(e.lifeJournal?.dearDiary?.trim()),
      },
    };
  }

  for (const m of memories) {
    if (!daysMap[m.memoryDate]) {
      daysMap[m.memoryDate] = {
        date: m.memoryDate,
        hasDiary: false,
        hasPhotos: false,
        photoCount: 0,
        memoryCount: 0,
        summary: null,
      };
    }
    daysMap[m.memoryDate].memoryCount += 1;
    daysMap[m.memoryDate].photoCount += m._count.photos;
    daysMap[m.memoryDate].hasPhotos = daysMap[m.memoryDate].photoCount > 0 || daysMap[m.memoryDate].memoryCount > 0;
  }

  res.json({
    year,
    month,
    days: Object.values(daysMap).sort((a, b) => a.date.localeCompare(b.date)),
  });
}

export async function getCalendarDay(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) {
    throw new AppError(400, 'Invalid date format.', 'INVALID_DATE');
  }

  const [entry, memories] = await Promise.all([
    prisma.dailyEntry.findUnique({
      where: { ownerId_entryDate: { ownerId, entryDate: dateStr } },
      include: {
        wellness: true,
        adventure: true,
        lifeJournal: true,
        learning: true,
      },
    }),
    prisma.scrapbookMemory.findMany({
      where: { ownerId, memoryDate: dateStr },
      include: {
        album: { select: { id: true, name: true } },
        photos: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  res.json({ date: dateStr, entry, memories });
}

export async function getArchive(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const section = String(req.query.section || 'all');
  const search = String(req.query.search || '').trim().toLowerCase();
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const category = req.query.category ? String(req.query.category) : undefined;
  const sort = String(req.query.sort || 'newest');

  const dateFilter: Record<string, unknown> = { ownerId };
  if (year && Number.isInteger(year)) dateFilter.year = year;
  if (month && Number.isInteger(month) && month >= 1 && month <= 12) dateFilter.month = month;

  const [entries, dreams, memories, albums] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: dateFilter,
      include: {
        wellness: true,
        adventure: true,
        lifeJournal: true,
        learning: true,
      },
      orderBy: { entryDate: sort === 'oldest' ? 'asc' : 'desc' },
    }),
    prisma.dream.findMany({
      where: {
        ownerId,
        ...(year && Number.isInteger(year) ? { year } : {}),
        ...(category && category !== 'ALL' ? { category } : {}),
      },
      orderBy: { createdAt: sort === 'oldest' ? 'asc' : 'desc' },
    }),
    prisma.scrapbookMemory.findMany({
      where: dateFilter,
      include: {
        album: { select: { id: true, name: true } },
        photos: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { memoryDate: sort === 'oldest' ? 'asc' : 'desc' },
    }),
    prisma.album.findMany({
      where: { ownerId },
      include: { _count: { select: { memories: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  const matchesSearch = (texts: Array<string | null | undefined>) => {
    if (!search) return true;
    return texts.some((t) => (t || '').toLowerCase().includes(search));
  };

  const filteredEntries = entries.filter((e) => {
    if (section === 'wellness' && !e.wellness) return false;
    if (section === 'adventures' && !e.adventure) return false;
    if (section === 'life' && !e.lifeJournal) return false;
    if (section === 'learning') {
      if (!e.learning) return false;
      if (category && category !== 'ALL' && e.learning.category !== category) return false;
    }
    return matchesSearch([
      e.entryDate,
      e.wellness?.exerciseType,
      e.wellness?.otherActivities,
      e.wellness?.howWasMyDay,
      e.wellness?.notes,
      e.adventure?.destination,
      e.adventure?.reason,
      e.adventure?.activities,
      e.adventure?.companions,
      e.adventure?.experience,
      e.adventure?.memorableMoments,
      e.lifeJournal?.classesAttended,
      e.lifeJournal?.collegeActivities,
      e.lifeJournal?.peopleMet,
      e.lifeJournal?.conversations,
      e.lifeJournal?.happyMoments,
      e.lifeJournal?.challenges,
      e.lifeJournal?.dearDiary,
      e.learning?.title,
      e.learning?.category,
      e.learning?.whatLearned,
      e.learning?.howLearned,
      e.learning?.notes,
    ]);
  });

  const filteredDreams = dreams.filter((d) => {
    if (section === 'dreams-pending' && d.completed) return false;
    if (section === 'dreams-completed' && !d.completed) return false;
    return matchesSearch([d.title, d.description, d.category, d.targetDate]);
  });

  const filteredMemories = memories.filter((m) =>
    matchesSearch([m.title, m.caption, m.description, m.album?.name, m.memoryDate])
  );

  res.json({
    entries: filteredEntries,
    dreams: filteredDreams,
    memories: filteredMemories,
    albums,
  });
}

export async function getOnThisDay(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateParam = req.query.date ? String(req.query.date) : getTodayLocalDateStr();
  const parsed = parseDateStr(dateParam);

  const [entries, memories] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: {
        ownerId,
        month: parsed.month,
        day: parsed.day,
        year: { lt: parsed.year },
      },
      include: {
        wellness: true,
        adventure: true,
        lifeJournal: true,
        learning: true,
      },
      orderBy: { year: 'desc' },
    }),
    prisma.scrapbookMemory.findMany({
      where: {
        ownerId,
        month: parsed.month,
        day: parsed.day,
        year: { lt: parsed.year },
      },
      include: {
        album: { select: { id: true, name: true } },
        photos: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { year: 'desc' },
    }),
  ]);

  res.json({
    date: parsed.dateStr,
    month: parsed.month,
    day: parsed.day,
    year: parsed.year,
    entries,
    memories,
  });
}
