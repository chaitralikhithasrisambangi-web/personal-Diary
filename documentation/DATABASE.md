# Database Schema — Lytra's Diary ♡

Database engine: **SQLite** managed by **Prisma ORM** (`server/prisma/schema.prisma`).
Default file location: `storage/data/lytras-diary.db` (gitignored, configurable via `DATABASE_URL`).

## Models

| Model | Purpose | Key Constraints & Relations |
| --- | --- | --- |
| `User` | Single Master Admin owner | UUID PK, unique `email`, `passwordHash`, `role`, `mustChangePassword` |
| `Session` | Server-side sessions | UUID PK, unique `tokenHash`, `csrfToken`, FK `userId` (`Cascade`), indexed `expiresAt` |
| `DailyEntry` | One diary page per owner+date | UUID PK, unique `(ownerId, entryDate)`, indexed `(ownerId, year, month)` and `(ownerId, month, day)` |
| `WellnessRecord` | Subsection A: My Wellness | 1:1 with `DailyEntry` (`Cascade`) |
| `AdventureRecord` | Subsection B: Little Adventures | 1:1 with `DailyEntry` (`Cascade`) |
| `LifeJournalRecord` | Subsection C: A Day in My Life + Dear Diary | 1:1 with `DailyEntry` (`Cascade`) |
| `LearningRecord` | Subsection D: Little Discoveries | 1:1 with `DailyEntry` (`Cascade`) |
| `Dream` | Goals & dreams | UUID PK, FK `ownerId` (`Cascade`), indexed `completed`, `category`, `year` |
| `Album` | Scrapbook photo albums | UUID PK, unique `(ownerId, name)` |
| `ScrapbookMemory` | Memory metadata & date | UUID PK, optional FK `albumId` (`SetNull`), indexed `year/month/day` |
| `ScrapbookPhoto` | Private image file metadata | UUID PK, unique `storageKey`, FK `memoryId` (`Cascade`) |
| `AppSettings` | Owner journal preferences | 1:1 with `User` (`Cascade`) |

SQLite foreign keys and WAL mode are enabled at runtime for durability and referential integrity.
