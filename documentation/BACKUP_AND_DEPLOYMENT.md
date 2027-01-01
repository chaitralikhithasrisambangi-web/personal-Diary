# Backup, Persistence & Deployment — Lytra's Diary ♡

## Persistent Storage Requirement

Never run Lytra's Diary on ephemeral storage without a persistent volume mounted for `storage/`.
The following directories must survive restarts and redeploys:

- `storage/data/` — SQLite database (`lytras-diary.db` + `-wal`/`-shm`)
- `storage/photos/` — Private uploaded photographs
- `storage/backups/` — Local backup snapshots

You can override storage paths using environment variables (`DATABASE_URL`, `STORAGE_ROOT`, `PHOTOS_DIR`, `BACKUPS_DIR`).

## Backups & Recovery

1. **In-App Snapshot**: Open **Settings → Create Full DB + Photo Backup**. This checkpoints SQLite WAL, copies `lytras-diary.db`, copies all files from `storage/photos/`, and writes a `manifest.json` under `storage/backups/backup-<timestamp>/`.
2. **JSON Export & Restore**: Open **Settings → Export JSON Archive** to download your complete structured journal data. You can re-import diary entries, dreams, and albums via **Restore from JSON Export**.
3. **Integrity Check**: Open **Settings → Check Integrity** to run SQLite `PRAGMA integrity_check;` and verify that every photo record in SQLite exists on disk.

## Production Deployment Checklist

- Set `NODE_ENV=production`.
- Set `COOKIE_SECURE=true` when serving over HTTPS.
- Generate a unique `SESSION_SECRET` (48+ random bytes).
- Mount a persistent disk volume for `storage/`.
- Build with `npm run build` and start with `npm start` (Express serves both `/api` and the compiled React SPA from `client/dist`).
- Never commit `.env`, `storage/`, `*.db`, or `initial-admin-credentials.txt`.
