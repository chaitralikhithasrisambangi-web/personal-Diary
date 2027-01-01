import fs from 'node:fs';
import path from 'node:path';
import { env, getSqliteDbPath } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { parseDateStr } from '../lib/dates.js';

export interface ExportPayload {
  format: 'lytras-diary-export-v1';
  exportedAt: string;
  owner: {
    email: string;
    displayName: string;
  };
  settings: unknown;
  dailyEntries: unknown[];
  dreams: unknown[];
  albums: unknown[];
  scrapbookMemories: unknown[];
}

export async function exportOwnerData(ownerId: string): Promise<ExportPayload> {
  const [user, settings, dailyEntries, dreams, albums, scrapbookMemories] = await Promise.all([
    prisma.user.findUnique({
      where: { id: ownerId },
      select: { email: true, displayName: true },
    }),
    prisma.appSettings.findUnique({ where: { userId: ownerId } }),
    prisma.dailyEntry.findMany({
      where: { ownerId },
      include: {
        wellness: true,
        adventure: true,
        lifeJournal: true,
        learning: true,
      },
      orderBy: { entryDate: 'desc' },
    }),
    prisma.dream.findMany({
      where: { ownerId },
      orderBy: [{ completed: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.album.findMany({
      where: { ownerId },
      orderBy: { name: 'asc' },
    }),
    prisma.scrapbookMemory.findMany({
      where: { ownerId },
      include: { photos: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { memoryDate: 'desc' },
    }),
  ]);

  if (!user) {
    throw new Error('Owner account not found.');
  }

  return {
    format: 'lytras-diary-export-v1',
    exportedAt: new Date().toISOString(),
    owner: user,
    settings,
    dailyEntries,
    dreams,
    albums,
    scrapbookMemories,
  };
}

export async function createDatabaseBackup(): Promise<{
  backupFile: string;
  backupName: string;
  sizeBytes: number;
  createdAt: string;
  photoCount: number;
}> {
  fs.mkdirSync(env.backupsDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(env.backupsDir, `backup-${timestamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  const dbPath = getSqliteDbPath();
  const backupDbPath = path.join(backupDir, 'lytras-diary.db');

  // Checkpoint SQLite WAL before copying if possible
  try {
    await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(FULL);');
  } catch {
    // SQLite may be in rollback journal mode; ignore
  }

  if (fs.existsSync(dbPath)) {
    await fs.promises.copyFile(dbPath, backupDbPath);
  } else {
    throw new Error('Database file not found for backup.');
  }

  // Backup private photos directory alongside the database snapshot
  const backupPhotosDir = path.join(backupDir, 'photos');
  let photoCount = 0;
  if (fs.existsSync(env.photosDir)) {
    fs.mkdirSync(backupPhotosDir, { recursive: true });
    const files = await fs.promises.readdir(env.photosDir);
    for (const file of files) {
      const src = path.join(env.photosDir, file);
      const stat = await fs.promises.stat(src);
      if (stat.isFile()) {
        await fs.promises.copyFile(src, path.join(backupPhotosDir, file));
        photoCount++;
      }
    }
  }

  const stat = await fs.promises.stat(backupDbPath);
  const manifest = {
    createdAt: new Date().toISOString(),
    dbSizeBytes: stat.size,
    photoCount,
  };
  await fs.promises.writeFile(
    path.join(backupDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf-8'
  );

  return {
    backupFile: backupDbPath,
    backupName: path.basename(backupDir),
    sizeBytes: stat.size,
    createdAt: manifest.createdAt,
    photoCount,
  };
}

export async function listBackups(): Promise<
  Array<{ name: string; createdAt: string; sizeBytes: number; photoCount: number }>
> {
  if (!fs.existsSync(env.backupsDir)) return [];
  const entries = await fs.promises.readdir(env.backupsDir, { withFileTypes: true });
  const results: Array<{ name: string; createdAt: string; sizeBytes: number; photoCount: number }> =
    [];

  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith('backup-')) continue;
    const manifestPath = path.join(env.backupsDir, entry.name, 'manifest.json');
    const dbPath = path.join(env.backupsDir, entry.name, 'lytras-diary.db');
    if (!fs.existsSync(dbPath)) continue;
    try {
      if (fs.existsSync(manifestPath)) {
        const raw = JSON.parse(await fs.promises.readFile(manifestPath, 'utf-8'));
        results.push({
          name: entry.name,
          createdAt: raw.createdAt || '',
          sizeBytes: Number(raw.dbSizeBytes || 0),
          photoCount: Number(raw.photoCount || 0),
        });
      } else {
        const stat = await fs.promises.stat(dbPath);
        results.push({
          name: entry.name,
          createdAt: stat.mtime.toISOString(),
          sizeBytes: stat.size,
          photoCount: 0,
        });
      }
    } catch {
      // Skip corrupted manifest
    }
  }

  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function checkDataIntegrity(ownerId: string): Promise<{
  ok: boolean;
  sqliteIntegrity: string;
  diaryCount: number;
  dreamCount: number;
  albumCount: number;
  memoryCount: number;
  photoCount: number;
  missingPhotoFiles: string[];
}> {
  const integrityRows = await prisma.$queryRawUnsafe<Array<{ integrity_check: string }>>(
    'PRAGMA integrity_check;'
  );
  const sqliteIntegrity = integrityRows?.[0]?.integrity_check || 'unknown';

  const [diaryCount, dreamCount, albumCount, memoryCount, photos] = await Promise.all([
    prisma.dailyEntry.count({ where: { ownerId } }),
    prisma.dream.count({ where: { ownerId } }),
    prisma.album.count({ where: { ownerId } }),
    prisma.scrapbookMemory.count({ where: { ownerId } }),
    prisma.scrapbookPhoto.findMany({
      where: { memory: { ownerId } },
      select: { id: true, storageKey: true, originalName: true },
    }),
  ]);

  const missingPhotoFiles: string[] = [];
  for (const photo of photos) {
    const filePath = path.join(env.photosDir, path.basename(photo.storageKey));
    if (!fs.existsSync(filePath)) {
      missingPhotoFiles.push(photo.originalName);
    }
  }

  return {
    ok: sqliteIntegrity === 'ok' && missingPhotoFiles.length === 0,
    sqliteIntegrity,
    diaryCount,
    dreamCount,
    albumCount,
    memoryCount,
    photoCount: photos.length,
    missingPhotoFiles,
  };
}

export async function restoreFromExportJson(
  ownerId: string,
  payload: ExportPayload
): Promise<{
  entriesRestored: number;
  dreamsRestored: number;
  albumsRestored: number;
}> {
  if (!payload || payload.format !== 'lytras-diary-export-v1') {
    throw new Error('Invalid backup export format. Expected lytras-diary-export-v1.');
  }

  let entriesRestored = 0;
  let dreamsRestored = 0;
  let albumsRestored = 0;

  // Restore albums (skip duplicates by name)
  if (Array.isArray(payload.albums)) {
    for (const rawAlbum of payload.albums) {
      const a = rawAlbum as { name?: string; description?: string };
      if (!a?.name || typeof a.name !== 'string') continue;
      await prisma.album.upsert({
        where: { ownerId_name: { ownerId, name: a.name.trim() } },
        update: { description: typeof a.description === 'string' ? a.description : '' },
        create: {
          ownerId,
          name: a.name.trim(),
          description: typeof a.description === 'string' ? a.description : '',
        },
      });
      albumsRestored++;
    }
  }

  // Restore dreams
  if (Array.isArray(payload.dreams)) {
    for (const rawDream of payload.dreams) {
      const d = rawDream as {
        id?: string;
        title?: string;
        description?: string;
        category?: string;
        targetDate?: string | null;
        completed?: boolean;
        completedAt?: string | null;
        year?: number;
      };
      if (!d?.title || !d?.category) continue;
      const existing = d.id
        ? await prisma.dream.findFirst({ where: { id: d.id, ownerId } })
        : null;
      if (existing) {
        await prisma.dream.update({
          where: { id: existing.id },
          data: {
            title: d.title,
            description: d.description || '',
            category: d.category,
            targetDate: d.targetDate || null,
            completed: Boolean(d.completed),
            completedAt: d.completedAt ? new Date(d.completedAt) : null,
            year: Number(d.year || 2027),
          },
        });
      } else {
        await prisma.dream.create({
          data: {
            ownerId,
            title: d.title,
            description: d.description || '',
            category: d.category,
            targetDate: d.targetDate || null,
            completed: Boolean(d.completed),
            completedAt: d.completedAt ? new Date(d.completedAt) : null,
            year: Number(d.year || 2027),
          },
        });
      }
      dreamsRestored++;
    }
  }

  // Restore daily entries (preserving all 4 subsections)
  if (Array.isArray(payload.dailyEntries)) {
    for (const rawEntry of payload.dailyEntries) {
      const e = rawEntry as {
        entryDate?: string;
        wellness?: Record<string, unknown> | null;
        adventure?: Record<string, unknown> | null;
        lifeJournal?: Record<string, unknown> | null;
        learning?: Record<string, unknown> | null;
      };
      if (!e?.entryDate) continue;
      const parsed = parseDateStr(e.entryDate);
      const entry = await prisma.dailyEntry.upsert({
        where: { ownerId_entryDate: { ownerId, entryDate: parsed.dateStr } },
        update: { year: parsed.year, month: parsed.month, day: parsed.day },
        create: {
          ownerId,
          entryDate: parsed.dateStr,
          year: parsed.year,
          month: parsed.month,
          day: parsed.day,
        },
      });

      if (e.wellness) {
        await prisma.wellnessRecord.upsert({
          where: { dailyEntryId: entry.id },
          update: {
            exercised: Boolean(e.wellness.exercised),
            exerciseHours: Number(e.wellness.exerciseHours || 0),
            exerciseMinutes: Number(e.wellness.exerciseMinutes || 0),
            exerciseType: String(e.wellness.exerciseType || ''),
            otherActivities: String(e.wellness.otherActivities || ''),
            howWasMyDay: String(e.wellness.howWasMyDay || ''),
            notes: String(e.wellness.notes || ''),
          },
          create: {
            dailyEntryId: entry.id,
            exercised: Boolean(e.wellness.exercised),
            exerciseHours: Number(e.wellness.exerciseHours || 0),
            exerciseMinutes: Number(e.wellness.exerciseMinutes || 0),
            exerciseType: String(e.wellness.exerciseType || ''),
            otherActivities: String(e.wellness.otherActivities || ''),
            howWasMyDay: String(e.wellness.howWasMyDay || ''),
            notes: String(e.wellness.notes || ''),
          },
        });
      }

      if (e.adventure) {
        await prisma.adventureRecord.upsert({
          where: { dailyEntryId: entry.id },
          update: {
            wentOutside: Boolean(e.adventure.wentOutside),
            destination: String(e.adventure.destination || ''),
            reason: String(e.adventure.reason || ''),
            activities: String(e.adventure.activities || ''),
            companions: String(e.adventure.companions || ''),
            experience: String(e.adventure.experience || ''),
            memorableMoments: String(e.adventure.memorableMoments || ''),
            notes: String(e.adventure.notes || ''),
          },
          create: {
            dailyEntryId: entry.id,
            wentOutside: Boolean(e.adventure.wentOutside),
            destination: String(e.adventure.destination || ''),
            reason: String(e.adventure.reason || ''),
            activities: String(e.adventure.activities || ''),
            companions: String(e.adventure.companions || ''),
            experience: String(e.adventure.experience || ''),
            memorableMoments: String(e.adventure.memorableMoments || ''),
            notes: String(e.adventure.notes || ''),
          },
        });
      }

      if (e.lifeJournal) {
        await prisma.lifeJournalRecord.upsert({
          where: { dailyEntryId: entry.id },
          update: {
            collegeAttendance: String(e.lifeJournal.collegeAttendance || ''),
            classesAttended: String(e.lifeJournal.classesAttended || ''),
            collegeActivities: String(e.lifeJournal.collegeActivities || ''),
            peopleMet: String(e.lifeJournal.peopleMet || ''),
            placesVisited: String(e.lifeJournal.placesVisited || ''),
            whatIAte: String(e.lifeJournal.whatIAte || ''),
            whatIDid: String(e.lifeJournal.whatIDid || ''),
            feelings: String(e.lifeJournal.feelings || ''),
            feelingsNotes: String(e.lifeJournal.feelingsNotes || ''),
            favouriteMoment: String(e.lifeJournal.favouriteMoment || ''),
            littleThings: String(e.lifeJournal.littleThings || ''),
            conversations: String(e.lifeJournal.conversations || ''),
            interestingIncidents: String(e.lifeJournal.interestingIncidents || ''),
            homeActivities: String(e.lifeJournal.homeActivities || ''),
            happyMoments: String(e.lifeJournal.happyMoments || ''),
            challenges: String(e.lifeJournal.challenges || ''),
            otherActivities: String(e.lifeJournal.otherActivities || ''),
            dearDiary: String(e.lifeJournal.dearDiary || ''),
          },
          create: {
            dailyEntryId: entry.id,
            collegeAttendance: String(e.lifeJournal.collegeAttendance || ''),
            classesAttended: String(e.lifeJournal.classesAttended || ''),
            collegeActivities: String(e.lifeJournal.collegeActivities || ''),
            peopleMet: String(e.lifeJournal.peopleMet || ''),
            placesVisited: String(e.lifeJournal.placesVisited || ''),
            whatIAte: String(e.lifeJournal.whatIAte || ''),
            whatIDid: String(e.lifeJournal.whatIDid || ''),
            feelings: String(e.lifeJournal.feelings || ''),
            feelingsNotes: String(e.lifeJournal.feelingsNotes || ''),
            favouriteMoment: String(e.lifeJournal.favouriteMoment || ''),
            littleThings: String(e.lifeJournal.littleThings || ''),
            conversations: String(e.lifeJournal.conversations || ''),
            interestingIncidents: String(e.lifeJournal.interestingIncidents || ''),
            homeActivities: String(e.lifeJournal.homeActivities || ''),
            happyMoments: String(e.lifeJournal.happyMoments || ''),
            challenges: String(e.lifeJournal.challenges || ''),
            otherActivities: String(e.lifeJournal.otherActivities || ''),
            dearDiary: String(e.lifeJournal.dearDiary || ''),
          },
        });
      }

      if (e.learning) {
        await prisma.learningRecord.upsert({
          where: { dailyEntryId: entry.id },
          update: {
            learnedNew: Boolean(e.learning.learnedNew),
            title: String(e.learning.title || ''),
            category: String(e.learning.category || ''),
            whatLearned: String(e.learning.whatLearned || ''),
            howLearned: String(e.learning.howLearned || ''),
            notes: String(e.learning.notes || ''),
          },
          create: {
            dailyEntryId: entry.id,
            learnedNew: Boolean(e.learning.learnedNew),
            title: String(e.learning.title || ''),
            category: String(e.learning.category || ''),
            whatLearned: String(e.learning.whatLearned || ''),
            howLearned: String(e.learning.howLearned || ''),
            notes: String(e.learning.notes || ''),
          },
        });
      }

      entriesRestored++;
    }
  }

  return { entriesRestored, dreamsRestored, albumsRestored };
}
