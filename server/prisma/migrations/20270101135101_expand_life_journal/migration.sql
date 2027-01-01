-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LifeJournalRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dailyEntryId" TEXT NOT NULL,
    "collegeAttendance" TEXT NOT NULL DEFAULT '',
    "classesAttended" TEXT NOT NULL DEFAULT '',
    "collegeActivities" TEXT NOT NULL DEFAULT '',
    "peopleMet" TEXT NOT NULL DEFAULT '',
    "placesVisited" TEXT NOT NULL DEFAULT '',
    "whatIAte" TEXT NOT NULL DEFAULT '',
    "whatIDid" TEXT NOT NULL DEFAULT '',
    "feelings" TEXT NOT NULL DEFAULT '',
    "feelingsNotes" TEXT NOT NULL DEFAULT '',
    "favouriteMoment" TEXT NOT NULL DEFAULT '',
    "littleThings" TEXT NOT NULL DEFAULT '',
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
INSERT INTO "new_LifeJournalRecord" ("challenges", "classesAttended", "collegeActivities", "collegeAttendance", "conversations", "createdAt", "dailyEntryId", "dearDiary", "happyMoments", "homeActivities", "id", "interestingIncidents", "otherActivities", "peopleMet", "updatedAt") SELECT "challenges", "classesAttended", "collegeActivities", "collegeAttendance", "conversations", "createdAt", "dailyEntryId", "dearDiary", "happyMoments", "homeActivities", "id", "interestingIncidents", "otherActivities", "peopleMet", "updatedAt" FROM "LifeJournalRecord";
DROP TABLE "LifeJournalRecord";
ALTER TABLE "new_LifeJournalRecord" RENAME TO "LifeJournalRecord";
CREATE UNIQUE INDEX "LifeJournalRecord_dailyEntryId_key" ON "LifeJournalRecord"("dailyEntryId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
