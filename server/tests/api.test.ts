import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { execSync } from 'node:child_process';

// Configure isolated temporary test storage and SQLite database BEFORE importing app
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lytra-test-'));
const tmpPhotos = path.join(tmpRoot, 'photos');
const tmpBackups = path.join(tmpRoot, 'backups');
const tmpData = path.join(tmpRoot, 'data');
fs.mkdirSync(tmpPhotos, { recursive: true });
fs.mkdirSync(tmpBackups, { recursive: true });
fs.mkdirSync(tmpData, { recursive: true });

const testDbFile = path.join(tmpData, 'test.db');
const testDbUrl = `file:${testDbFile.replace(/\\/g, '/')}`;

process.env.NODE_ENV = 'test';
process.env.STORAGE_ROOT = tmpRoot;
process.env.PHOTOS_DIR = tmpPhotos;
process.env.BACKUPS_DIR = tmpBackups;
process.env.DATABASE_URL = testDbUrl;
process.env.COOKIE_SECURE = 'false';
process.env.INITIAL_ADMIN_EMAIL = 'test-owner@diary.local';

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

let app: ReturnType<typeof import('../src/app.js').createApp>;
let initialPassword = '';
let disconnectPrisma: () => Promise<void>;

function extractCookie(cookies: string[] | undefined, name: string): string {
  if (!cookies) return '';
  for (const c of cookies) {
    if (c.startsWith(`${name}=`)) {
      return decodeURIComponent(c.split(';')[0].slice(name.length + 1));
    }
  }
  return '';
}

describe("Lytra's Diary — Full-Stack API Integration Tests", () => {
  const agent = request.agent('http://localhost');
  let csrfToken = '';
  let superAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    const serverDir = path.resolve(import.meta.dirname, '..');
    execSync('npx prisma db push --skip-generate --accept-data-loss', {
      cwd: serverDir,
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: 'pipe',
    });

    const { createApp } = await import('../src/app.js');
    const { initializeMasterAdmin } = await import('../src/services/initAdmin.js');
    const prismaMod = await import('../src/lib/prisma.js');
    disconnectPrisma = prismaMod.disconnectPrisma;

    const init = await initializeMasterAdmin();
    expect(init.created).toBe(true);
    expect(init.needsSetup).toBe(true);
    initialPassword = 'OwnerChosenPass2027';

    app = createApp();
    superAgent = request.agent(app);
  }, 30000);

  afterAll(async () => {
    if (disconnectPrisma) await disconnectPrisma();
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {
      // ignore cleanup lock on Windows
    }
  });

  it('serves public health check without leaking private data', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('does not expose public registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'hacker@evil.com',
      password: 'Password12345',
    });
    expect([401, 403, 404]).toContain(res.status);
  });

  it('blocks unauthenticated access to protected endpoints and photos', async () => {
    const dashRes = await request(app).get('/api/dashboard');
    expect(dashRes.status).toBe(401);
    const diaryRes = await request(app).get('/api/diary');
    expect(diaryRes.status).toBe(401);
    const photoRes = await request(app).get('/api/photos/some-fake-id');
    expect(photoRes.status).toBe(401);
  });

  it('requires first-time passcode setup, allows it only once, and opens dashboard immediately', async () => {
    const statusBefore = await request(app).get('/api/auth/status');
    expect(statusBefore.status).toBe(200);
    expect(statusBefore.body.needsSetup).toBe(true);

    const loginBefore = await request(app).post('/api/auth/login').send({
      passcode: 'anything',
    });
    expect(loginBefore.status).toBe(409);

    const setupRes = await superAgent.post('/api/auth/setup-passcode').send({
      passcode: initialPassword,
      confirmPasscode: initialPassword,
    });
    expect(setupRes.status).toBe(201);
    expect(setupRes.body.owner.displayName).toBe('Lytra');

    const statusAfter = await request(app).get('/api/auth/status');
    expect(statusAfter.body.needsSetup).toBe(false);

    // Calling setup-passcode a second time is permanently blocked
    const setupAgain = await request(app).post('/api/auth/setup-passcode').send({
      passcode: 'Attacker123',
      confirmPasscode: 'Attacker123',
    });
    expect(setupAgain.status).toBe(403);
    expect(setupAgain.body.code).toBe('ALREADY_CONFIGURED');

    const setCookies = setupRes.headers['set-cookie'] as string[] | undefined;
    csrfToken = extractCookie(setCookies, 'lytra_csrf');
    expect(csrfToken).toBeTruthy();

    // Dashboard opens immediately
    const dashRes = await superAgent.get('/api/dashboard');
    expect(dashRes.status).toBe(200);

    // Wrong passcode rejected
    const wrongLogin = await request(app).post('/api/auth/login').send({
      passcode: 'wrong-passcode',
    });
    expect(wrongLogin.status).toBe(401);

    // Change passcode WITHOUT CSRF token must be rejected
    const noCsrf = await superAgent.post('/api/auth/change-passcode').send({
      currentPasscode: initialPassword,
      newPasscode: 'MyNewPasscode2027',
    });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.code).toBe('CSRF_INVALID');

    // Change passcode WITH valid CSRF token succeeds
    const changed = await superAgent
      .post('/api/auth/change-passcode')
      .set('X-CSRF-Token', csrfToken)
      .send({
        currentPasscode: initialPassword,
        newPasscode: 'MyNewPasscode2027',
      });
    expect(changed.status).toBe(200);
    expect(changed.body.ok).toBe(true);
  });

  it('creates, updates, prevents duplicates, and reads all 4 diary subsections', async () => {
    const save1 = await superAgent
      .put('/api/diary')
      .set('X-CSRF-Token', csrfToken)
      .send({
        entryDate: '2027-01-01',
        wellness: {
          exercised: true,
          exerciseHours: 1,
          exerciseMinutes: 15,
          exerciseType: 'Morning Walk',
          howWasMyDay: 'Peaceful and bright',
        },
        adventure: {
          wentOutside: true,
          destination: 'Botanical Café',
          companions: 'Solo date',
          memorableMoments: 'Sunlight through the window',
        },
        lifeJournal: {
          collegeAttendance: 'HOLIDAY',
          dearDiary: 'Dear Diary, welcome to 2027. Everything feels calm and full of promise.',
        },
        learning: {
          learnedNew: true,
          title: 'TypeScript Generics',
          category: 'Programming',
          whatLearned: 'Writing reusable typed helpers cleanly.',
        },
      });
    expect(save1.status).toBe(200);
    expect(save1.body.ok).toBe(true);
    const entryId = save1.body.entry.id;

    // Updating the same date upserts (no duplicate)
    const save2 = await superAgent
      .put('/api/diary')
      .set('X-CSRF-Token', csrfToken)
      .send({
        entryDate: '2027-01-01',
        wellness: { howWasMyDay: 'Peaceful, warm, and grateful' },
      });
    expect(save2.status).toBe(200);
    expect(save2.body.entry.id).toBe(entryId);
    expect(save2.body.entry.wellness.exerciseType).toBe('Morning Walk');
    expect(save2.body.entry.adventure.destination).toBe('Botanical Café');

    // Cross-year entry for On This Day
    const pastSave = await superAgent
      .put('/api/diary')
      .set('X-CSRF-Token', csrfToken)
      .send({
        entryDate: '2026-01-01',
        lifeJournal: { dearDiary: 'Last year on this day I hoped for a calm new year.' },
      });
    expect(pastSave.status).toBe(200);

    const listRes = await superAgent.get('/api/diary?year=2027');
    expect(listRes.status).toBe(200);
    expect(listRes.body.entries).toHaveLength(1);

    const otdRes = await superAgent.get('/api/on-this-day?date=2027-01-01');
    expect(otdRes.status).toBe(200);
    expect(otdRes.body.entries).toHaveLength(1);
    expect(otdRes.body.entries[0].year).toBe(2026);
  });

  it('supports Dreams CRUD with real completion tracking', async () => {
    const createRes = await superAgent
      .post('/api/dreams')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: 'Finish reading 12 classic novels',
        category: 'Personal Growth',
        targetDate: '2027-12-31',
        year: 2027,
      });
    expect(createRes.status).toBe(201);
    const dreamId = createRes.body.dream.id;

    // Complete dream
    const completeRes = await superAgent
      .patch(`/api/dreams/${dreamId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: true });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.dream.completed).toBe(true);
    expect(completeRes.body.dream.completedAt).toBeTruthy();

    const listRes = await superAgent.get('/api/dreams');
    expect(listRes.body.summary.progressPercent).toBe(100);
    expect(listRes.body.summary.completedCount).toBe(1);

    // Reopen
    const reopenRes = await superAgent
      .patch(`/api/dreams/${dreamId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ completed: false });
    expect(reopenRes.body.dream.completed).toBe(false);
    expect(reopenRes.body.dream.completedAt).toBeNull();
  });

  it('uploads private photos, serves only when authenticated, edits memory, and deletes file safely', async () => {
    const albumRes = await superAgent
      .post('/api/albums')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Winter 2027', description: 'Cozy mornings' });
    expect(albumRes.status).toBe(201);
    const albumId = albumRes.body.album.id;

    const memRes = await superAgent
      .post('/api/memories')
      .set('X-CSRF-Token', csrfToken)
      .field('title', 'First Coffee of 2027')
      .field('caption', 'Cream & cinnamon')
      .field('memoryDate', '2027-01-01')
      .field('albumId', albumId)
      .attach('photos', TINY_PNG, { filename: 'coffee.png', contentType: 'image/png' });
    expect(memRes.status).toBe(201);
    expect(memRes.body.memory.photos).toHaveLength(1);
    const photo = memRes.body.memory.photos[0];
    const memoryId = memRes.body.memory.id;

    // Verify file exists in private storage dir
    const storedPath = path.join(tmpPhotos, photo.storageKey);
    expect(fs.existsSync(storedPath)).toBe(true);

    // Unauthenticated retrieval blocked
    const unauthPhoto = await request(app).get(`/api/photos/${photo.id}`);
    expect(unauthPhoto.status).toBe(401);

    // Authenticated retrieval succeeds
    const authPhoto = await superAgent.get(`/api/photos/${photo.id}`);
    expect(authPhoto.status).toBe(200);
    expect(authPhoto.headers['content-type']).toContain('image/png');

    // Editing memory preserves photo reference
    const editRes = await superAgent
      .patch(`/api/memories/${memoryId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ caption: 'Warm mocha & journal pages' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.memory.photos).toHaveLength(1);

    // Verify calendar highlights both diary and photo for 2027-01-01
    const calRes = await superAgent.get('/api/calendar?year=2027&month=1');
    expect(calRes.status).toBe(200);
    const marker = calRes.body.days.find((d: { date: string }) => d.date === '2027-01-01');
    expect(marker).toBeTruthy();
    expect(marker.hasDiary).toBe(true);
    expect(marker.hasPhotos).toBe(true);
    expect(marker.photoCount).toBe(1);

    // Verify archive search finds our records
    const archiveRes = await superAgent.get('/api/archive?search=Botanical');
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.entries).toHaveLength(1);

    // Verify wrapped stats reflect real DB records
    const wrappedRes = await superAgent.get('/api/stats/wrapped?year=2027');
    expect(wrappedRes.status).toBe(200);
    expect(wrappedRes.body.hasData).toBe(true);
    expect(wrappedRes.body.totals.totalDiaryEntries).toBe(1);
    expect(wrappedRes.body.totals.exerciseRecords).toBe(1);
    expect(wrappedRes.body.totals.outdoorAdventures).toBe(1);
    expect(wrappedRes.body.totals.learningRecords).toBe(1);
    expect(wrappedRes.body.totals.totalPhotographs).toBe(1);

    // Empty future year reports hasData: false
    const emptyWrapped = await superAgent.get('/api/stats/wrapped?year=2030');
    expect(emptyWrapped.body.hasData).toBe(false);

    // Integrity check reports healthy
    const integrity = await superAgent.get('/api/backup/integrity');
    expect(integrity.status).toBe(200);
    expect(integrity.body.ok).toBe(true);

    // Backup creates snapshot with photo
    const backup = await superAgent.post('/api/backup/create').set('X-CSRF-Token', csrfToken);
    expect(backup.status).toBe(201);
    expect(backup.body.backup.photoCount).toBe(1);

    // Delete memory removes file safely from disk
    const delRes = await superAgent.delete(`/api/memories/${memoryId}`).set('X-CSRF-Token', csrfToken);
    expect(delRes.status).toBe(200);
    expect(fs.existsSync(storedPath)).toBe(false);
  });
});
