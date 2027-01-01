import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { createDreamSchema, updateDreamSchema } from '../validation/schemas.js';

export async function listDreams(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const status = String(req.query.status || 'all');
  const category = req.query.category ? String(req.query.category) : undefined;
  const year = req.query.year ? Number(req.query.year) : undefined;
  const search = req.query.search ? String(req.query.search).trim() : undefined;

  const where: Record<string, unknown> = { ownerId };
  if (status === 'pending') where.completed = false;
  if (status === 'completed') where.completed = true;
  if (category && category !== 'ALL') where.category = category;
  if (year && Number.isInteger(year)) where.year = year;
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { description: { contains: search } },
      { category: { contains: search } },
    ];
  }

  const [dreams, totalCount, completedCount] = await Promise.all([
    prisma.dream.findMany({
      where,
      orderBy: [{ completed: 'asc' }, { targetDate: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.dream.count({ where: { ownerId } }),
    prisma.dream.count({ where: { ownerId, completed: true } }),
  ]);

  const pendingCount = totalCount - completedCount;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  res.json({
    dreams,
    summary: {
      totalCount,
      completedCount,
      pendingCount,
      progressPercent,
    },
  });
}

export async function createDream(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const parsed = createDreamSchema.parse(req.body);

  const dream = await prisma.dream.create({
    data: {
      ownerId,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      targetDate: parsed.targetDate,
      year: parsed.year,
      completed: false,
    },
  });

  res.status(201).json({ ok: true, dream });
}

export async function updateDream(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.dream.findFirst({ where: { id, ownerId } });
  if (!existing) {
    throw new AppError(404, 'Dream not found.', 'NOT_FOUND');
  }

  const parsed = updateDreamSchema.parse(req.body);
  const data: Record<string, unknown> = {};
  if (parsed.title !== undefined) data.title = parsed.title;
  if (parsed.description !== undefined) data.description = parsed.description;
  if (parsed.category !== undefined) data.category = parsed.category;
  if (parsed.targetDate !== undefined) data.targetDate = parsed.targetDate;
  if (parsed.year !== undefined) data.year = parsed.year;
  if (parsed.completed !== undefined) {
    data.completed = parsed.completed;
    data.completedAt = parsed.completed
      ? existing.completedAt || new Date()
      : null;
  }

  const dream = await prisma.dream.update({
    where: { id: existing.id },
    data,
  });

  res.json({ ok: true, dream });
}

export async function deleteDream(req: Request, res: Response): Promise<void> {
  const ownerId = req.user!.id;
  const id = String(req.params.id || '');
  const existing = await prisma.dream.findFirst({ where: { id, ownerId } });
  if (!existing) {
    throw new AppError(404, 'Dream not found.', 'NOT_FOUND');
  }

  await prisma.dream.delete({ where: { id: existing.id } });
  res.json({ ok: true, deletedId: existing.id });
}
