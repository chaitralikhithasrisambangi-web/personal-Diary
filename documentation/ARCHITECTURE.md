# Architecture — Lytra's Diary ♡

## Structure

```
My diary/
├── client/                  # React + TypeScript + Vite + Tailwind CSS v4
│   └── src/
│       ├── components/      # FloralDecor, CommonUI (PageHeader, SaveStatusBadge, ConfirmDialog, PhotoLightbox)
│       ├── context/         # AuthContext (session, CSRF, theme)
│       ├── layouts/         # AppLayout (responsive vintage sidebar + mobile drawer)
│       ├── pages/           # Login, ForceChangePassword, Dashboard, DailyDiary, Dreams, Scrapbook, Calendar, Archive, Wrapped, OnThisDay, Settings
│       ├── services/        # apiFetch wrapper with credentials + CSRF header
│       ├── styles/          # Vintage Mocha design tokens & custom CSS
│       └── types/           # Shared TypeScript interfaces
├── server/                  # Node.js + Express + TypeScript REST API
│   ├── prisma/              # schema.prisma + SQLite migrations
│   ├── src/
│   │   ├── config/          # Environment loader & storage directory resolver
│   │   ├── controllers/     # Route handlers (auth, dashboard, diary, dreams, scrapbook, calendar, archive, stats, settings)
│   │   ├── lib/             # Prisma client, security helpers, date validation
│   │   ├── middleware/      # Session auth, CSRF validation, password-change gate, error handler
│   │   ├── routes/          # Express router mounting all /api endpoints
│   │   ├── scripts/         # initDb.ts, resetAdminPassword.ts
│   │   ├── services/        # initAdmin, backupService, dailyPrompts
│   │   ├── storage/         # Private file storage with magic-byte validation & path traversal protection
│   │   └── validation/      # Zod request schemas
│   └── tests/               # Supertest + Vitest end-to-end API integration tests
├── storage/                 # Gitignored persistent private storage
│   ├── data/                # SQLite database file (lytras-diary.db)
│   ├── photos/              # UUID-keyed private image files
│   └── backups/             # Timestamped DB + photo snapshot folders
└── documentation/           # Project documentation
```

## Security Model

1. **Single-Owner Authentication**: Only one `MASTER_ADMIN` account is permitted. `/api/auth/register` always returns `403`.
2. **Password Hashing**: `bcryptjs` with cost factor 12. Initial password is generated with `crypto.randomInt` on first run and written once to the gitignored `initial-admin-credentials.txt`.
3. **Sessions**: Opaque 256-bit random tokens stored as SHA-256 hashes in SQLite `Session` table, delivered via HTTP-only `SameSite=Lax` cookies.
4. **CSRF Protection**: Double-submit + server-session verification via `lytra_csrf` cookie and `X-CSRF-Token` header on all state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests.
5. **Private Photo Storage**: Uploaded images are validated by both MIME type and binary magic bytes, saved under UUID filenames outside any public static folder, and served exclusively via `GET /api/photos/:id` after verifying owner authentication.
6. **Path Traversal Protection**: All file paths are resolved and verified against the configured `PHOTOS_DIR` root.
