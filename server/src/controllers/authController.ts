import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../lib/security.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  changePasscodeSchema,
  loginSchema,
  setupPasscodeSchema,
  updateProfileSchema,
} from '../validation/schemas.js';

const SETUP_SENTINEL = '!SETUP_REQUIRED!';

function cookieOptions(httpOnly: boolean) {
  return {
    httpOnly,
    secure: env.cookieSecure || env.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: env.sessionTtlDays * 24 * 60 * 60 * 1000,
  };
}

function ownerNeedsSetup(owner: { mustChangePassword: boolean; passwordHash: string }): boolean {
  return owner.mustChangePassword || owner.passwordHash === SETUP_SENTINEL || !owner.passwordHash;
}

async function createOwnerSession(req: Request, res: Response, ownerId: string) {
  await prisma.session
    .deleteMany({ where: { expiresAt: { lte: new Date() } } })
    .catch(() => {});

  const rawSessionToken = generateOpaqueToken(32);
  const csrfToken = generateOpaqueToken(24);
  const tokenHash = hashToken(rawSessionToken);
  const expiresAt = new Date(Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId: ownerId,
      tokenHash,
      csrfToken,
      userAgent: req.get('user-agent')?.slice(0, 250) || null,
      ipAddress: req.ip || null,
      expiresAt,
    },
  });

  res.cookie(env.sessionCookieName, rawSessionToken, cookieOptions(true));
  res.cookie(env.csrfCookieName, csrfToken, cookieOptions(false));
  return csrfToken;
}

export async function getAuthStatus(_req: Request, res: Response): Promise<void> {
  const owner = await prisma.user.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { mustChangePassword: true, passwordHash: true },
  });
  res.json({
    needsSetup: !owner || ownerNeedsSetup(owner),
  });
}

export async function setupPasscode(req: Request, res: Response): Promise<void> {
  const { passcode } = setupPasscodeSchema.parse(req.body);
  const existing = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });

  if (existing && !ownerNeedsSetup(existing)) {
    throw new AppError(
      403,
      'A private passcode has already been created. Please unlock your diary with it.',
      'ALREADY_CONFIGURED'
    );
  }

  const passwordHash = await hashPassword(passcode);

  const owner = existing
    ? await prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: existing.id },
          data: {
            role: 'OWNER',
            passwordHash,
            mustChangePassword: false,
            passwordChangedAt: new Date(),
          },
          select: {
            id: true,
            displayName: true,
            passwordChangedAt: true,
            createdAt: true,
          },
        });
        await tx.session.deleteMany({ where: { userId: existing.id } });
        return updated;
      })
    : await prisma.user.create({
        data: {
          email: 'owner@lytras-diary.local',
          displayName: 'Lytra',
          role: 'OWNER',
          passwordHash,
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          settings: { create: {} },
        },
        select: {
          id: true,
          displayName: true,
          passwordChangedAt: true,
          createdAt: true,
        },
      });

  const csrfToken = await createOwnerSession(req, res, owner.id);
  console.log('[auth/setup-passcode] SUCCESS owner created their private passcode');

  res.status(201).json({
    ok: true,
    owner: {
      id: owner.id,
      displayName: owner.displayName,
      passcodeChangedAt: owner.passwordChangedAt,
      createdAt: owner.createdAt,
    },
    csrfToken,
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { passcode } = loginSchema.parse(req.body);

  const owner = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!owner || ownerNeedsSetup(owner)) {
    throw new AppError(
      409,
      'Please create your private passcode first.',
      'SETUP_REQUIRED'
    );
  }

  const valid = await verifyPassword(passcode, owner.passwordHash);
  if (!valid) {
    console.warn(`[auth/login] FAILED reason=passcode_mismatch inputLength=${passcode.length}`);
    throw new AppError(401, 'Incorrect passcode. Please try again.', 'INVALID_PASSCODE');
  }

  const csrfToken = await createOwnerSession(req, res, owner.id);
  console.log('[auth/login] SUCCESS owner unlocked diary');

  res.json({
    owner: {
      id: owner.id,
      displayName: owner.displayName,
      passcodeChangedAt: owner.passwordChangedAt,
      createdAt: owner.createdAt,
    },
    csrfToken,
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const rawToken = req.cookies?.[env.sessionCookieName];
  if (rawToken && typeof rawToken === 'string') {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  res.clearCookie(env.sessionCookieName, { path: '/' });
  res.clearCookie(env.csrfCookieName, { path: '/' });
  res.json({ ok: true, message: 'Your diary has been locked.' });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Not unlocked.', 'UNAUTHENTICATED');
  }
  const settings = await prisma.appSettings.findUnique({
    where: { userId: req.user.id },
  });
  res.json({
    owner: req.user,
    csrfToken: req.csrfToken,
    settings,
  });
}

export async function changePasscode(req: Request, res: Response): Promise<void> {
  if (!req.user || !req.sessionId) {
    throw new AppError(401, 'Not unlocked.', 'UNAUTHENTICATED');
  }
  const { currentPasscode, newPasscode } = changePasscodeSchema.parse(req.body);

  if (currentPasscode === newPasscode) {
    throw new AppError(
      400,
      'Your new passcode must be different from your current passcode.',
      'SAME_PASSCODE'
    );
  }

  const owner = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!owner) {
    throw new AppError(404, 'Owner profile not found.', 'NOT_FOUND');
  }

  const matches = await verifyPassword(currentPasscode, owner.passwordHash);
  if (!matches) {
    throw new AppError(400, 'Current passcode is incorrect.', 'INVALID_CURRENT_PASSCODE');
  }

  const newHash = await hashPassword(newPasscode);

  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: owner.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
      select: {
        id: true,
        displayName: true,
        passwordChangedAt: true,
        createdAt: true,
      },
    });
    await tx.session.deleteMany({
      where: { userId: owner.id, id: { not: req.sessionId } },
    });
    return u;
  });

  res.json({
    ok: true,
    message: 'Passcode updated successfully.',
    owner: {
      id: updated.id,
      displayName: updated.displayName,
      passcodeChangedAt: updated.passwordChangedAt,
      createdAt: updated.createdAt,
    },
  });
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Not unlocked.', 'UNAUTHENTICATED');
  }
  const { displayName } = updateProfileSchema.parse(req.body);
  const updated = await prisma.user.update({
    where: { id: req.user.id },
    data: { displayName },
    select: {
      id: true,
      displayName: true,
      passwordChangedAt: true,
      createdAt: true,
    },
  });
  res.json({
    ok: true,
    owner: {
      id: updated.id,
      displayName: updated.displayName,
      passcodeChangedAt: updated.passwordChangedAt,
      createdAt: updated.createdAt,
    },
  });
}
