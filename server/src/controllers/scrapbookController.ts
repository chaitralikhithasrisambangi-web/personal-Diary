import fs from 'node:fs';
import type { Request, Response } from 'express';
import { parseDateStr } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  deletePrivatePhoto,
  resolveSafePhotoPath,
  savePrivatePhoto,
} from '../storage/fileStorage.js';
import {
  createAlbumSchema,
  createMemorySchema,
  updateAlbumSchema,
  updateMemorySchema,
} from '../validation/schemas.js';

export async function listAlbums(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const albums = await prisma.album.findMany({
    where: { ownerId },
    include: {
      _count: { select: { memories: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json({ albums });
}

export async function createAlbum(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const parsed = createAlbumSchema.parse(req.body);

  const album = await prisma.album.create({
    data: {
      ownerId,
      name: parsed.name,
      description: parsed.description,
    },
    include: { _count: { select: { memories: true } } },
  });

  res.status(201).json({ ok: true, album });
}

export async function updateAlbum(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.album.findFirst({ where: { id, ownerId } });
  if (!existing) throw new AppError(404, 'Album not found.', 'NOT_FOUND');

  const parsed = updateAlbumSchema.parse(req.body);
  const album = await prisma.album.update({
    where: { id: existing.id },
    data: parsed,
    include: { _count: { select: { memories: true } } },
  });
  res.json({ ok: true, album });
}

export async function deleteAlbum(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.album.findFirst({ where: { id, ownerId } });
  if (!existing) throw new AppError(404, 'Album not found.', 'NOT_FOUND');

  await prisma.album.delete({ where: { id: existing.id } });
  res.json({ ok: true, deletedId: existing.id });
}

export async function listMemories(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const albumId = req.query.albumId ? String(req.query.albumId) : undefined;
  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const search = req.query.search ? String(req.query.search).trim() : undefined;

  const where: Record<string, unknown> = { ownerId };
  if (albumId === 'NONE') {
    where.albumId = null;
  } else if (albumId && albumId !== 'ALL') {
    where.albumId = albumId;
  }
  if (year && Number.isInteger(year)) where.year = year;
  if (month && Number.isInteger(month) && month >= 1 && month <= 12) where.month = month;
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { caption: { contains: search } },
      { description: { contains: search } },
    ];
  }

  const memories = await prisma.scrapbookMemory.findMany({
    where,
    include: {
      album: { select: { id: true, name: true } },
      photos: { orderBy: { sortOrder: 'asc' } },
    },
    orderBy: [{ memoryDate: 'desc' }, { createdAt: 'desc' }],
  });

  res.json({ memories });
}

export async function createMemoryWithPhotos(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const parsed = createMemorySchema.parse(req.body);
  const { dateStr, year, month, day } = parseDateStr(parsed.memoryDate);

  if (parsed.albumId) {
    const album = await prisma.album.findFirst({
      where: { id: parsed.albumId, ownerId },
    });
    if (!album) throw new AppError(404, 'Selected album not found.', 'NOT_FOUND');
  }

  const files = (req.files as Express.Multer.File[] | undefined) || [];
  const savedKeys: string[] = [];

  try {
    const photoRecords: Array<{
      storageKey: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      sortOrder: number;
    }> = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const { storageKey } = await savePrivatePhoto(f.buffer, f.mimetype);
      savedKeys.push(storageKey);
      photoRecords.push({
        storageKey,
        originalName: f.originalname.slice(0, 200),
        mimeType: f.mimetype,
        sizeBytes: f.size,
        sortOrder: i,
      });
    }

    const memory = await prisma.scrapbookMemory.create({
      data: {
        ownerId,
        albumId: parsed.albumId || null,
        title: parsed.title || '',
        caption: parsed.caption,
        description: parsed.description,
        memoryDate: dateStr,
        year,
        month,
        day,
        photos: {
          create: photoRecords,
        },
      },
      include: {
        album: { select: { id: true, name: true } },
        photos: { orderBy: { sortOrder: 'asc' } },
      },
    });

    res.status(201).json({ ok: true, memory });
  } catch (err) {
    // Cleanup any files saved before the failure
    await Promise.all(savedKeys.map((k) => deletePrivatePhoto(k)));
    if (err instanceof Error && err.message.includes('image')) {
      throw new AppError(400, err.message, 'INVALID_IMAGE');
    }
    throw err;
  }
}

export async function addPhotosToMemory(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const memoryId = String(req.params.id || '');
  const memory = await prisma.scrapbookMemory.findFirst({
    where: { id: memoryId, ownerId },
    include: { photos: { orderBy: { sortOrder: 'desc' }, take: 1 } },
  });
  if (!memory) throw new AppError(404, 'Memory not found.', 'NOT_FOUND');

  const files = (req.files as Express.Multer.File[] | undefined) || [];
  if (files.length === 0) {
    throw new AppError(400, 'Please select at least one photo to upload.', 'NO_FILES');
  }

  const savedKeys: string[] = [];
  const startOrder = (memory.photos[0]?.sortOrder ?? -1) + 1;

  try {
    const created = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const { storageKey } = await savePrivatePhoto(f.buffer, f.mimetype);
      savedKeys.push(storageKey);
      const photo = await prisma.scrapbookPhoto.create({
        data: {
          memoryId: memory.id,
          storageKey,
          originalName: f.originalname.slice(0, 200),
          mimeType: f.mimetype,
          sizeBytes: f.size,
          sortOrder: startOrder + i,
        },
      });
      created.push(photo);
    }
    res.status(201).json({ ok: true, photos: created });
  } catch (err) {
    await Promise.all(savedKeys.map((k) => deletePrivatePhoto(k)));
    if (err instanceof Error && err.message.includes('image')) {
      throw new AppError(400, err.message, 'INVALID_IMAGE');
    }
    throw err;
  }
}

export async function updateMemory(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.scrapbookMemory.findFirst({ where: { id, ownerId } });
  if (!existing) throw new AppError(404, 'Memory not found.', 'NOT_FOUND');

  const parsed = updateMemorySchema.parse(req.body);
  const data: Record<string, unknown> = {};
  if (parsed.title !== undefined) data.title = parsed.title;
  if (parsed.caption !== undefined) data.caption = parsed.caption;
  if (parsed.description !== undefined) data.description = parsed.description;
  if (parsed.albumId !== undefined) {
    if (parsed.albumId) {
      const album = await prisma.album.findFirst({
        where: { id: parsed.albumId, ownerId },
      });
      if (!album) throw new AppError(404, 'Selected album not found.', 'NOT_FOUND');
    }
    data.albumId = parsed.albumId;
  }
  if (parsed.memoryDate !== undefined) {
    const d = parseDateStr(parsed.memoryDate);
    data.memoryDate = d.dateStr;
    data.year = d.year;
    data.month = d.month;
    data.day = d.day;
  }

  const memory = await prisma.scrapbookMemory.update({
    where: { id: existing.id },
    data,
    include: {
      album: { select: { id: true, name: true } },
      photos: { orderBy: { sortOrder: 'asc' } },
    },
  });

  res.json({ ok: true, memory });
}

export async function deleteMemory(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.scrapbookMemory.findFirst({
    where: { id, ownerId },
    include: { photos: true },
  });
  if (!existing) throw new AppError(404, 'Memory not found.', 'NOT_FOUND');

  await prisma.scrapbookMemory.delete({ where: { id: existing.id } });
  await Promise.all(existing.photos.map((p) => deletePrivatePhoto(p.storageKey)));

  res.json({ ok: true, deletedId: existing.id, deletedPhotos: existing.photos.length });
}

export async function servePrivatePhoto(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const photoId = String(req.params.id || '');

  const photo = await prisma.scrapbookPhoto.findFirst({
    where: {
      id: photoId,
      memory: { ownerId },
    },
  });

  if (!photo) {
    throw new AppError(404, 'Photograph not found.', 'NOT_FOUND');
  }

  const filePath = resolveSafePhotoPath(photo.storageKey);
  if (!fs.existsSync(filePath)) {
    throw new AppError(404, 'Photograph file is missing from storage.', 'FILE_MISSING');
  }

  res.setHeader('Content-Type', photo.mimeType);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
}

export async function deletePhoto(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const photoId = String(req.params.id || '');

  const photo = await prisma.scrapbookPhoto.findFirst({
    where: {
      id: photoId,
      memory: { ownerId },
    },
  });

  if (!photo) {
    throw new AppError(404, 'Photograph not found.', 'NOT_FOUND');
  }

  await prisma.scrapbookPhoto.delete({ where: { id: photo.id } });
  await deletePrivatePhoto(photo.storageKey);

  res.json({ ok: true, deletedId: photo.id });
}
