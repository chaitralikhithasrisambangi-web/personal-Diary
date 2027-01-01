-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT 'Lytra',
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MASTER_ADMIN',
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "passwordChangedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "csrfToken" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DailyEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "entryDate" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DailyEntry_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WellnessRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyEntryId" TEXT NOT NULL,
    "exercised" BOOLEAN NOT NULL DEFAULT false,
    "exerciseHours" INTEGER NOT NULL DEFAULT 0,
    "exerciseMinutes" INTEGER NOT NULL DEFAULT 0,
    "exerciseType" TEXT NOT NULL DEFAULT '',
    "otherActivities" TEXT NOT NULL DEFAULT '',
    "howWasMyDay" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WellnessRecord_dailyEntryId_fkey" FOREIGN KEY ("dailyEntryId") REFERENCES "DailyEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AdventureRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyEntryId" TEXT NOT NULL,
    "wentOutside" BOOLEAN NOT NULL DEFAULT false,
    "destination" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "activities" TEXT NOT NULL DEFAULT '',
    "companions" TEXT NOT NULL DEFAULT '',
    "experience" TEXT NOT NULL DEFAULT '',
    "memorableMoments" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AdventureRecord_dailyEntryId_fkey" FOREIGN KEY ("dailyEntryId") REFERENCES "DailyEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LifeJournalRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyEntryId" TEXT NOT NULL,
    "collegeAttendance" TEXT NOT NULL DEFAULT '',
    "classesAttended" TEXT NOT NULL DEFAULT '',
    "collegeActivities" TEXT NOT NULL DEFAULT '',
    "peopleMet" TEXT NOT NULL DEFAULT '',
    "conversations" TEXT NOT NULL DEFAULT '',
    "interestingIncidents" TEXT NOT NULL DEFAULT '',
    "homeActivities" TEXT NOT NULL DEFAULT '',
    "happyMoments" TEXT NOT NULL DEFAULT '',
    "challenges" TEXT NOT NULL DEFAULT '',
    "otherActivities" TEXT NOT NULL DEFAULT '',
    "dearDiary" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LifeJournalRecord_dailyEntryId_fkey" FOREIGN KEY ("dailyEntryId") REFERENCES "DailyEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LearningRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyEntryId" TEXT NOT NULL,
    "learnedNew" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "whatLearned" TEXT NOT NULL DEFAULT '',
    "howLearned" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LearningRecord_dailyEntryId_fkey" FOREIGN KEY ("dailyEntryId") REFERENCES "DailyEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Dream" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL,
    "targetDate" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" DATETIME,
    "year" INTEGER NOT NULL DEFAULT 2027,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Dream_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Album" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Album_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScrapbookMemory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "albumId" TEXT,
    "title" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "memoryDate" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScrapbookMemory_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ScrapbookMemory_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "Album" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScrapbookPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memoryId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScrapbookPhoto_memoryId_fkey" FOREIGN KEY ("memoryId") REFERENCES "ScrapbookMemory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "themeVariant" TEXT NOT NULL DEFAULT 'vintage-mocha',
    "fontScale" TEXT NOT NULL DEFAULT 'comfortable',
    "autosaveEnabled" BOOLEAN NOT NULL DEFAULT true,
    "autosaveIntervalSec" INTEGER NOT NULL DEFAULT 3,
    "defaultYear" INTEGER NOT NULL DEFAULT 2027,
    "showDailyPrompt" BOOLEAN NOT NULL DEFAULT true,
    "showFloralAccents" BOOLEAN NOT NULL DEFAULT true,
    "journalTitle" TEXT NOT NULL DEFAULT 'Lytra''s Diary',
    "journalTagline" TEXT NOT NULL DEFAULT 'My days, my dreams, my memories.',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AppSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "DailyEntry_ownerId_year_month_idx" ON "DailyEntry"("ownerId", "year", "month");

-- CreateIndex
CREATE INDEX "DailyEntry_ownerId_month_day_idx" ON "DailyEntry"("ownerId", "month", "day");

-- CreateIndex
CREATE INDEX "DailyEntry_entryDate_idx" ON "DailyEntry"("entryDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyEntry_ownerId_entryDate_key" ON "DailyEntry"("ownerId", "entryDate");

-- CreateIndex
CREATE UNIQUE INDEX "WellnessRecord_dailyEntryId_key" ON "WellnessRecord"("dailyEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "AdventureRecord_dailyEntryId_key" ON "AdventureRecord"("dailyEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "LifeJournalRecord_dailyEntryId_key" ON "LifeJournalRecord"("dailyEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "LearningRecord_dailyEntryId_key" ON "LearningRecord"("dailyEntryId");

-- CreateIndex
CREATE INDEX "Dream_ownerId_completed_idx" ON "Dream"("ownerId", "completed");

-- CreateIndex
CREATE INDEX "Dream_ownerId_category_idx" ON "Dream"("ownerId", "category");

-- CreateIndex
CREATE INDEX "Dream_ownerId_year_idx" ON "Dream"("ownerId", "year");

-- CreateIndex
CREATE INDEX "Album_ownerId_idx" ON "Album"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Album_ownerId_name_key" ON "Album"("ownerId", "name");

-- CreateIndex
CREATE INDEX "ScrapbookMemory_ownerId_year_month_idx" ON "ScrapbookMemory"("ownerId", "year", "month");

-- CreateIndex
CREATE INDEX "ScrapbookMemory_ownerId_month_day_idx" ON "ScrapbookMemory"("ownerId", "month", "day");

-- CreateIndex
CREATE INDEX "ScrapbookMemory_ownerId_albumId_idx" ON "ScrapbookMemory"("ownerId", "albumId");

-- CreateIndex
CREATE INDEX "ScrapbookMemory_memoryDate_idx" ON "ScrapbookMemory"("memoryDate");

-- CreateIndex
CREATE UNIQUE INDEX "ScrapbookPhoto_storageKey_key" ON "ScrapbookPhoto"("storageKey");

-- CreateIndex
CREATE INDEX "ScrapbookPhoto_memoryId_idx" ON "ScrapbookPhoto"("memoryId");

-- CreateIndex
CREATE UNIQUE INDEX "AppSettings_userId_key" ON "AppSettings"("userId");
