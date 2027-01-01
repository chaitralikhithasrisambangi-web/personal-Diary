import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { hashToken, safeEqual } from '../lib/security.js';
import { AppError } from './errorHandler.js';

export interface OwnerProfile {
  id: string;
  displayName: string;
  passcodeChangedAt: Date | null;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: OwnerProfile;
      sessionId?: string;
      csrfToken?: string;
    }
  }
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    if (!rawToken || typeof rawToken !== 'string') {
      return next(new AppError(401, 'Please unlock Lytra\'s Diary with your passcode.', 'UNAUTHENTICATED'));
    }

    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            passwordChangedAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      return next(new AppError(401, 'Your session has expired. Please unlock your diary again.', 'SESSION_EXPIRED'));
    }

    // CSRF validation on state-changing requests
    if (MUTATING_METHODS.has(req.method.toUpperCase())) {
      const headerToken = req.get('x-csrf-token') || '';
      const cookieToken = req.cookies?.[env.csrfCookieName] || '';
      if (
        !headerToken ||
        !cookieToken ||
        !safeEqual(headerToken, session.csrfToken) ||
        !safeEqual(cookieToken, session.csrfToken)
      ) {
        return next(new AppError(403, 'Invalid security token. Please refresh and try again.', 'CSRF_INVALID'));
      }
    }

    // Update lastUsedAt occasionally (avoid excessive SQLite writes)
    if (Date.now() - session.lastUsedAt.getTime() > 5 * 60 * 1000) {
      prisma.session
        .update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })
        .catch(() => {});
    }

    req.user = {
      id: session.user.id,
      displayName: session.user.displayName,
      passcodeChangedAt: session.user.passwordChangedAt,
      createdAt: session.user.createdAt,
    };
    req.sessionId = session.id;
    req.csrfToken = session.csrfToken;
    next();
  } catch (err) {
    next(err);
  }
}
