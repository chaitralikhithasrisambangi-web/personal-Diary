import type { Request, Response } from 'express';
import { isValidDateStr, parseDateStr } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  adventureSchema,
  learningSchema,
  lifeJournalSchema,
  upsertDailyEntrySchema,
  wellnessSchema,
} from '../validation/schemas.js';

const includeSubsections = {
  wellness: true,
  adventure: true,
  lifeJournal: true,
  learning: true,
};

export async function listDiaryEntries(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));

  const where: Record<string, unknown> = { ownerId };
  if (year && Number.isInteger(year)) where.year = year;
  if (month && Number.isInteger(month) && month >= 1 && month <= 12) where.month = month;

  const entries = await prisma.dailyEntry.findMany({
    where,
    include: includeSubsections,
    orderBy: { entryDate: 'desc' },
    take: limit,
  });

  res.json({ entries });
}

export async function getDiaryEntryByDate(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) {
    throw new AppError(400, 'Invalid date format. Expected YYYY-MM-DD.', 'INVALID_DATE');
  }

  const entry = await prisma.dailyEntry.findUnique({
    where: { ownerId_entryDate: { ownerId, entryDate: dateStr } },
    include: includeSubsections,
  });

  res.json({ entry: entry || null, date: dateStr });
}

export async function upsertDiaryEntry(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const parsed = upsertDailyEntrySchema.parse(req.body);
  const { dateStr, year, month, day } = parseDateStr(parsed.entryDate);

  const entry = await prisma.$transaction(async (tx) => {
    const base = await tx.dailyEntry.upsert({
      where: { ownerId_entryDate: { ownerId, entryDate: dateStr } },
      update: { year, month, day },
      create: { ownerId, entryDate: dateStr, year, month, day },
    });

    if (parsed.wellness !== undefined) {
      const existing = await tx.wellnessRecord.findUnique({ where: { dailyEntryId: base.id } });
      const data = wellnessSchema.parse({ ...(existing || {}), ...parsed.wellness });
      await tx.wellnessRecord.upsert({
        where: { dailyEntryId: base.id },
        update: data,
        create: { dailyEntryId: base.id, ...data },
      });
    }

    if (parsed.adventure !== undefined) {
      const existing = await tx.adventureRecord.findUnique({ where: { dailyEntryId: base.id } });
      const data = adventureSchema.parse({ ...(existing || {}), ...parsed.adventure });
      await tx.adventureRecord.upsert({
        where: { dailyEntryId: base.id },
        update: data,
        create: { dailyEntryId: base.id, ...data },
      });
    }

    if (parsed.lifeJournal !== undefined) {
      const existing = await tx.lifeJournalRecord.findUnique({ where: { dailyEntryId: base.id } });
      const data = lifeJournalSchema.parse({ ...(existing || {}), ...parsed.lifeJournal });
      await tx.lifeJournalRecord.upsert({
        where: { dailyEntryId: base.id },
        update: data,
        create: { dailyEntryId: base.id, ...data },
      });
    }

    if (parsed.learning !== undefined) {
      const existing = await tx.learningRecord.findUnique({ where: { dailyEntryId: base.id } });
      const data = learningSchema.parse({ ...(existing || {}), ...parsed.learning });
      await tx.learningRecord.upsert({
        where: { dailyEntryId: base.id },
        update: data,
        create: { dailyEntryId: base.id, ...data },
      });
    }

    return tx.dailyEntry.findUnique({
      where: { id: base.id },
      include: includeSubsections,
    });
  });

  res.json({
    ok: true,
    savedAt: new Date().toISOString(),
    entry,
  });
}

async function ensureEntryForOwner(ownerId: string, dateStr: string) {
  const { year, month, day } = parseDateStr(dateStr);
  return prisma.dailyEntry.upsert({
    where: { ownerId_entryDate: { ownerId, entryDate: dateStr } },
    update: { year, month, day },
    create: { ownerId, entryDate: dateStr, year, month, day },
  });
}

export async function upsertWellness(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) throw new AppError(400, 'Invalid date.', 'INVALID_DATE');
  const data = wellnessSchema.parse(req.body);
  const entry = await ensureEntryForOwner(ownerId, dateStr);
  const record = await prisma.wellnessRecord.upsert({
    where: { dailyEntryId: entry.id },
    update: data,
    create: { dailyEntryId: entry.id, ...data },
  });
  await prisma.dailyEntry.update({ where: { id: entry.id }, data: { updatedAt: new Date() } });
  res.json({ ok: true, savedAt: new Date().toISOString(), wellness: record });
}

export async function upsertAdventure(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) throw new AppError(400, 'Invalid date.', 'INVALID_DATE');
  const data = adventureSchema.parse(req.body);
  const entry = await ensureEntryForOwner(ownerId, dateStr);
  const record = await prisma.adventureRecord.upsert({
    where: { dailyEntryId: entry.id },
    update: data,
    create: { dailyEntryId: entry.id, ...data },
  });
  await prisma.dailyEntry.update({ where: { id: entry.id }, data: { updatedAt: new Date() } });
  res.json({ ok: true, savedAt: new Date().toISOString(), adventure: record });
}

export async function upsertLifeJournal(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) throw new AppError(400, 'Invalid date.', 'INVALID_DATE');
  const data = lifeJournalSchema.parse(req.body);
  const entry = await ensureEntryForOwner(ownerId, dateStr);
  const record = await prisma.lifeJournalRecord.upsert({
    where: { dailyEntryId: entry.id },
    update: data,
    create: { dailyEntryId: entry.id, ...data },
  });
  await prisma.dailyEntry.update({ where: { id: entry.id }, data: { updatedAt: new Date() } });
  res.json({ ok: true, savedAt: new Date().toISOString(), lifeJournal: record });
}

export async function upsertLearning(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const dateStr = String(req.params.date || '');
  if (!isValidDateStr(dateStr)) throw new AppError(400, 'Invalid date.', 'INVALID_DATE');
  const data = learningSchema.parse(req.body);
  const entry = await ensureEntryForOwner(ownerId, dateStr);
  const record = await prisma.learningRecord.upsert({
    where: { dailyEntryId: entry.id },
    update: data,
    create: { dailyEntryId: entry.id, ...data },
  });
  await prisma.dailyEntry.update({ where: { id: entry.id }, data: { updatedAt: new Date() } });
  res.json({ ok: true, savedAt: new Date().toISOString(), learning: record });
}

export async function deleteDiaryEntry(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const idOrDate = String(req.params.id || '');

  const existing = isValidDateStr(idOrDate)
    ? await prisma.dailyEntry.findUnique({
        where: { ownerId_entryDate: { ownerId, entryDate: idOrDate } },
      })
    : await prisma.dailyEntry.findFirst({ where: { id: idOrDate, ownerId } });

  if (!existing) {
    throw new AppError(404, 'Diary entry not found.', 'NOT_FOUND');
  }

  await prisma.dailyEntry.delete({ where: { id: existing.id } });
  res.json({ ok: true, deletedId: existing.id, entryDate: existing.entryDate });
}
