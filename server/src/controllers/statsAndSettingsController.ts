import type { Request, Response } from 'express';
import { getMonthNames, getTodayLocalDateStr } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  checkDataIntegrity,
  createDatabaseBackup,
  exportOwnerData,
  listBackups,
  restoreFromExportJson,
  type ExportPayload,
} from '../services/backupService.js';
import { updateSettingsSchema } from '../validation/schemas.js';

export async function getWrappedStats(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const year = Number(req.query.year || 2027);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new AppError(400, 'Invalid year parameter.', 'INVALID_YEAR');
  }

  const [entries, dreams, memories, photoCount] = await Promise.all([
    prisma.dailyEntry.findMany({
      where: { ownerId, year },
      include: {
        wellness: true,
        adventure: true,
        lifeJournal: true,
        learning: true,
      },
      orderBy: { entryDate: 'asc' },
    }),
    prisma.dream.findMany({
      where: { ownerId, year },
    }),
    prisma.scrapbookMemory.findMany({
      where: { ownerId, year },
      include: { _count: { select: { photos: true } } },
    }),
    prisma.scrapbookPhoto.count({
      where: { memory: { ownerId, year } },
    }),
  ]);

  const monthNames = getMonthNames();
  const monthlyActivity = monthNames.map((name, idx) => ({
    month: idx + 1,
    name: name.slice(0, 3),
    fullName: name,
    entries: 0,
    exercises: 0,
    adventures: 0,
    learnings: 0,
    memories: 0,
    photos: 0,
  }));

  let exerciseDays = 0;
  let totalExerciseMinutes = 0;
  let outdoorAdventures = 0;
  let learningRecords = 0;
  let totalWordsWritten = 0;
  const learningByCategoryMap = new Map<string, number>();

  for (const e of entries) {
    const mIdx = e.month - 1;
    if (monthlyActivity[mIdx]) monthlyActivity[mIdx].entries += 1;

    if (e.wellness?.exercised) {
      exerciseDays += 1;
      totalExerciseMinutes += (e.wellness.exerciseHours || 0) * 60 + (e.wellness.exerciseMinutes || 0);
      if (monthlyActivity[mIdx]) monthlyActivity[mIdx].exercises += 1;
    }
    if (e.adventure?.wentOutside) {
      outdoorAdventures += 1;
      if (monthlyActivity[mIdx]) monthlyActivity[mIdx].adventures += 1;
    }
    if (e.learning?.learnedNew) {
      learningRecords += 1;
      const cat = e.learning.category || 'Uncategorized';
      learningByCategoryMap.set(cat, (learningByCategoryMap.get(cat) || 0) + 1);
      if (monthlyActivity[mIdx]) monthlyActivity[mIdx].learnings += 1;
    }
    if (e.lifeJournal?.dearDiary) {
      const words = e.lifeJournal.dearDiary.trim().split(/\s+/).filter(Boolean).length;
      totalWordsWritten += words;
    }
  }

  for (const m of memories) {
    const mIdx = m.month - 1;
    if (monthlyActivity[mIdx]) {
      monthlyActivity[mIdx].memories += 1;
      monthlyActivity[mIdx].photos += m._count.photos;
    }
  }

  const dreamsCompleted = dreams.filter((d) => d.completed).length;
  const dreamsPending = dreams.length - dreamsCompleted;
  const learningByCategory = Array.from(learningByCategoryMap.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  const hasData = entries.length > 0 || dreams.length > 0 || memories.length > 0;

  res.json({
    year,
    hasData,
    totals: {
      totalDiaryEntries: entries.length,
      totalRecordedDays: new Set(entries.map((e) => e.entryDate)).size,
      exerciseRecords: exerciseDays,
      totalExerciseMinutes,
      outdoorAdventures,
      learningRecords,
      dreamsCompleted,
      dreamsPending,
      totalDreams: dreams.length,
      totalPhotographs: photoCount,
      totalScrapbookMemories: memories.length,
      totalWordsWritten,
    },
    monthlyActivity,
    learningByCategory,
  });
}

export async function getSettings(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const settings = await prisma.appSettings.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  const backups = await listBackups();
  res.json({
    user: req.user,
    settings,
    backups,
  });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const userId = req.user!.id;
  const parsed = updateSettingsSchema.parse(req.body);
  const settings = await prisma.appSettings.upsert({
    where: { userId },
    update: parsed,
    create: { userId, ...parsed },
  });
  res.json({ ok: true, settings });
}

export async function exportData(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const payload = await exportOwnerData(ownerId);
  const filename = `lytras-diary-export-${getTodayLocalDateStr()}.json`;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(payload, null, 2));
}

export async function createBackup(req: Request, res: Response): Promise<void> {
  const result = await createDatabaseBackup();
  res.status(201).json({
    ok: true,
    backup: {
      name: result.backupName,
      createdAt: result.createdAt,
      sizeBytes: result.sizeBytes,
      photoCount: result.photoCount,
    },
  });
}

export async function getBackups(req: Request, res: Response): Promise<void> {
  const backups = await listBackups();
  res.json({ backups });
}

export async function getIntegrity(req: Request, res: Response): Promise<void> {
  const report = await checkDataIntegrity(req.user!.id);
  res.json(report);
}

export async function restoreData(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const payload = req.body as ExportPayload;
  try {
    const summary = await restoreFromExportJson(ownerId, payload);
    res.json({ ok: true, ...summary });
  } catch (err) {
    throw new AppError(
      400,
      err instanceof Error ? err.message : 'Failed to restore data from export.',
      'RESTORE_FAILED'
    );
  }
}
