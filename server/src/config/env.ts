
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SERVER_ROOT = path.resolve(__dirname, '..', '..');
const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// Load local environment configuration.
const rootEnv = path.join(PROJECT_ROOT, '.env');
const serverEnv = path.join(SERVER_ROOT, '.env');

if (fs.existsSync(serverEnv)) {
  dotenv.config({ path: serverEnv });
} else if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}

// Render may inject /var/data for services configured with persistent
// storage. A Free instance cannot write there, so use app-local storage.
const isRenderFree =
  process.env.RENDER === 'true' &&
  process.env.RENDER_SERVICE_TYPE === 'web' &&
  process.env.STORAGE_ROOT === '/var/data' &&
  !process.env.RENDER_DISK_PATH;

function resolveDir(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  return path.isAbsolute(value)
    ? value
    : path.resolve(SERVER_ROOT, value);
}

const configuredStorageRoot = isRenderFree
  ? undefined
  : process.env.STORAGE_ROOT;

const storageRoot = resolveDir(
  configuredStorageRoot,
  path.join(PROJECT_ROOT, 'storage')
);

const dataDir = path.join(storageRoot, 'data');

const photosDir = resolveDir(
  isRenderFree ? undefined : process.env.PHOTOS_DIR,
  path.join(storageRoot, 'photos')
);

const backupsDir = resolveDir(
  isRenderFree ? undefined : process.env.BACKUPS_DIR,
  path.join(storageRoot, 'backups')
);

// Create private storage directories.
for (const dir of [storageRoot, dataDir, photosDir, backupsDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Configure SQLite database.
const defaultDbPath = path.join(dataDir, 'lytras-diary.db')
  .replace(/\\/g, '/');

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${defaultDbPath}`;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 3001),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  serverRoot: SERVER_ROOT,
  projectRoot: PROJECT_ROOT,
  storageRoot,
  dataDir,
  photosDir,
  backupsDir,
  databaseUrl: process.env.DATABASE_URL,
  sessionCookieName: 'lytra_session',
  csrfCookieName: 'lytra_csrf',
  sessionSecret:
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  sessionTtlDays: Math.max(1, Number(process.env.SESSION_TTL_DAYS || 14)),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  maxUploadSizeBytes:
    Math.max(1, Number(process.env.MAX_UPLOAD_SIZE_MB || 10)) * 1024 * 1024,
  initialAdminEmail:
    (process.env.INITIAL_ADMIN_EMAIL || 'lytra@diary.local')
      .trim()
      .toLowerCase(),
  initialCredentialsFile: path.join(
    process.env.NODE_ENV === 'test' ? storageRoot : PROJECT_ROOT,
    'owner-passcode.txt'
  ),
};

export function getSqliteDbPath(): string {
  const url = env.databaseUrl;

  if (!url.startsWith('file:')) {
    throw new Error('Only SQLite file: DATABASE_URL is supported.');
  }

  const rawPath = url.slice('file:'.length);

  if (path.isAbsolute(rawPath)) {
    return rawPath;
  }

  return path.resolve(SERVER_ROOT, 'prisma', rawPath);
}
