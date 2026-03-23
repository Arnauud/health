PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS "ImportJob" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "fileName" TEXT NOT NULL,
  "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "parserVersion" TEXT NOT NULL,
  "recordCount" INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS "HealthRecord" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sourceRecordKey" TEXT NOT NULL,
  "appleType" TEXT NOT NULL,
  "metricType" TEXT NOT NULL,
  "sourceName" TEXT,
  "unit" TEXT,
  "valueNumber" REAL,
  "valueText" TEXT,
  "startAt" DATETIME NOT NULL,
  "endAt" DATETIME NOT NULL,
  "importJobId" TEXT NOT NULL,
  CONSTRAINT "HealthRecord_importJobId_fkey"
    FOREIGN KEY ("importJobId") REFERENCES "ImportJob" ("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "HealthRecord_sourceRecordKey_key"
ON "HealthRecord" ("sourceRecordKey");

CREATE INDEX IF NOT EXISTS "HealthRecord_metricType_startAt_idx"
ON "HealthRecord" ("metricType", "startAt");

CREATE TABLE IF NOT EXISTS "DailySummary" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "date" DATETIME NOT NULL,
  "sleepHours" REAL,
  "restingHeartRateAvg" REAL,
  "heartRateAvg" REAL,
  "hrvAvg" REAL,
  "respiratoryRateAvg" REAL,
  "wristTempAvg" REAL,
  "steps" INTEGER,
  "activeEnergyKcal" REAL,
  "workoutMinutes" REAL,
  "readinessStatus" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "DailySummary_date_key"
ON "DailySummary" ("date");
