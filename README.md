# Lytra's Diary ♡

> *My days, my dreams, my memories.*

A private, single-owner full-stack digital journal built with a **Vintage Mocha Journal** aesthetic, local SQLite database via Prisma ORM, Express + TypeScript REST API, and private server-side photograph storage.

## Key Features

- **Single-Owner Master Admin Auth**: bcrypt password hashing, HTTP-only session cookies, CSRF token protection, rate limiting, no public registration, and mandatory password change on first login.
- **Home Dashboard**: Current date, personal greeting, daily writing prompt, shortcuts, recent diary entries, recent Polaroid photographs, dreams snapshot, and monthly overview.
- **Daily Diary (4 Subsections)**:
  - **A. My Wellness** — Exercise tracking, duration, type, mood, other activities, notes.
  - **B. Little Adventures** — Outings, destination, reason, companions, activities, experience, memorable moments.
  - **C. A Day in My Life** — College attendance, classes, people met, conversations, happy moments, challenges, and the free-form **Dear Diary...** editor.
  - **D. Little Discoveries** — Learning log with categories, what/how you learned, and notes.
  - Includes **autosave**, **manual save**, **save-status indicator**, and confirmation on delete.
- **My 2027 Dreams**: Unlimited goals across 8 categories, pending/completed views, target dates, completion dates, and real progress tracking.
- **Scrapbook of Memories**: Custom albums, multiple photo uploads, Polaroid-style gallery, month/year filters, edit details while preserving photo files, lightbox viewer, and safe file deletion.
- **Memory Calendar**: Interactive monthly calendar highlighting diary entries and photos, supporting future years.
- **Saved Details (Personal Archive)**: Central search, filters, sorting, open/edit/delete across everything.
- **My 2027 Wrapped**: Real-database annual summary with Recharts visualizations (and graceful empty states).
- **On This Day**: Nostalgic view across previous years on the same calendar date.
- **Settings**: Account details, change password, paper palette themes, reading comfort scale, JSON export/restore, full DB + photo snapshots, and SQLite integrity checks.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide React, Recharts
- **Backend**: Node.js, Express, TypeScript, Zod, Multer, Helmet, express-rate-limit
- **Database**: SQLite + Prisma ORM + migrations
- **Auth & Security**: `bcryptjs`, HTTP-only cookies, CSRF protection, private authenticated photo delivery

Zero external database providers, zero BaaS dependencies, and zero fake/mock data.

## Quick Start

1. **Install dependencies** (already installed if built locally):
   ```bash
   npm run install:all
   ```
2. **Initialize database & Master Admin** (already completed during setup):
   ```bash
   npm run db:generate
   npm run db:deploy
   ```
3. **Run in production mode** (serves both the built frontend and API on `http://localhost:3001`):
   ```bash
   npm run build
   npm start
   ```
   Or run development mode in two terminals:
   ```bash
   npm run dev:server   # API at http://localhost:3001
   npm run dev:client   # UI  at http://localhost:5173
   ```

## Local Password Reset

If you ever forget your password, run this locally on your machine:

```bash
cd server
npm run reset-password
```

It generates a new cryptographically secure password, revokes all old sessions, and forces a password change at your next login.

## Documentation

- [Architecture](documentation/ARCHITECTURE.md)
- [Database Schema](documentation/DATABASE.md)
- [Backup & Deployment](documentation/BACKUP_AND_DEPLOYMENT.md)
