import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { env } from '../config/env.js';
import * as authCtrl from '../controllers/authController.js';
import * as calCtrl from '../controllers/calendarAndArchiveController.js';
import * as dashCtrl from '../controllers/dashboardController.js';
import * as diaryCtrl from '../controllers/diaryController.js';
import * as dreamsCtrl from '../controllers/dreamsController.js';
import * as scrapCtrl from '../controllers/scrapbookController.js';
import * as statsCtrl from '../controllers/statsAndSettingsController.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { isAllowedImageMime } from '../storage/fileStorage.js';

export const apiRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many sign-in attempts. Please wait a few minutes before trying again.',
    code: 'RATE_LIMITED',
  },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageMime(file.mimetype)) {
      cb(new AppError(400, 'Only image files (JPEG, PNG, WebP, GIF, AVIF) are allowed.', 'INVALID_IMAGE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

// Public health check (no private data exposed)
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', app: "Lytra's Diary" });
});

// Simple private single-owner passcode access (first-time setup allowed ONLY once)
apiRouter.get('/auth/status', asyncHandler(authCtrl.getAuthStatus));
apiRouter.post('/auth/setup-passcode', authLimiter, asyncHandler(authCtrl.setupPasscode));
apiRouter.post('/auth/login', authLimiter, asyncHandler(authCtrl.login));
apiRouter.post('/auth/logout', asyncHandler(authCtrl.logout));
apiRouter.get('/auth/me', requireAuth, asyncHandler(authCtrl.getMe));
apiRouter.post('/auth/change-passcode', requireAuth, asyncHandler(authCtrl.changePasscode));

// All routes below require unlocked private owner session
const protectedRouter = Router();
protectedRouter.use(requireAuth);

// Profile
protectedRouter.patch('/account', asyncHandler(authCtrl.updateProfile));

// Dashboard
protectedRouter.get('/dashboard', asyncHandler(dashCtrl.getDashboard));

// Daily Diary & 4 subsections
protectedRouter.get('/diary', asyncHandler(diaryCtrl.listDiaryEntries));
protectedRouter.get('/diary/:date', asyncHandler(diaryCtrl.getDiaryEntryByDate));
protectedRouter.put('/diary', asyncHandler(diaryCtrl.upsertDiaryEntry));
protectedRouter.put('/diary/:date/wellness', asyncHandler(diaryCtrl.upsertWellness));
protectedRouter.put('/diary/:date/adventure', asyncHandler(diaryCtrl.upsertAdventure));
protectedRouter.put('/diary/:date/life', asyncHandler(diaryCtrl.upsertLifeJournal));
protectedRouter.put('/diary/:date/learning', asyncHandler(diaryCtrl.upsertLearning));
protectedRouter.delete('/diary/:id', asyncHandler(diaryCtrl.deleteDiaryEntry));

// Dreams
protectedRouter.get('/dreams', asyncHandler(dreamsCtrl.listDreams));
protectedRouter.post('/dreams', asyncHandler(dreamsCtrl.createDream));
protectedRouter.patch('/dreams/:id', asyncHandler(dreamsCtrl.updateDream));
protectedRouter.delete('/dreams/:id', asyncHandler(dreamsCtrl.deleteDream));

// Albums
protectedRouter.get('/albums', asyncHandler(scrapCtrl.listAlbums));
protectedRouter.post('/albums', asyncHandler(scrapCtrl.createAlbum));
protectedRouter.patch('/albums/:id', asyncHandler(scrapCtrl.updateAlbum));
protectedRouter.delete('/albums/:id', asyncHandler(scrapCtrl.deleteAlbum));

// Scrapbook memories & private photos
protectedRouter.get('/memories', asyncHandler(scrapCtrl.listMemories));
protectedRouter.post('/memories', upload.array('photos', 20), asyncHandler(scrapCtrl.createMemoryWithPhotos));
protectedRouter.patch('/memories/:id', asyncHandler(scrapCtrl.updateMemory));
protectedRouter.post('/memories/:id/photos', upload.array('photos', 20), asyncHandler(scrapCtrl.addPhotosToMemory));
protectedRouter.delete('/memories/:id', asyncHandler(scrapCtrl.deleteMemory));

protectedRouter.get('/photos/:id', asyncHandler(scrapCtrl.servePrivatePhoto));
protectedRouter.delete('/photos/:id', asyncHandler(scrapCtrl.deletePhoto));

// Calendar
protectedRouter.get('/calendar', asyncHandler(calCtrl.getCalendarMonth));
protectedRouter.get('/calendar/day/:date', asyncHandler(calCtrl.getCalendarDay));

// Archive / Saved Details
protectedRouter.get('/archive', asyncHandler(calCtrl.getArchive));

// On This Day
protectedRouter.get('/on-this-day', asyncHandler(calCtrl.getOnThisDay));

// 2027 Wrapped / Stats
protectedRouter.get('/stats/wrapped', asyncHandler(statsCtrl.getWrappedStats));

// Settings, Export, Backup & Restore
protectedRouter.get('/settings', asyncHandler(statsCtrl.getSettings));
protectedRouter.patch('/settings', asyncHandler(statsCtrl.updateSettings));
protectedRouter.get('/backup/export', asyncHandler(statsCtrl.exportData));
protectedRouter.post('/backup/create', asyncHandler(statsCtrl.createBackup));
protectedRouter.get('/backup/list', asyncHandler(statsCtrl.getBackups));
protectedRouter.get('/backup/integrity', asyncHandler(statsCtrl.getIntegrity));
protectedRouter.post('/backup/restore', asyncHandler(statsCtrl.restoreData));

apiRouter.use(protectedRouter);
