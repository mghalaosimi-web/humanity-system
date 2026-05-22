-- =============================================================================
-- Advanced Import System — Additive SQL Tables
-- File: prisma/manual/create-import-tables.sql
--
-- Strictly additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS
-- Safe to run multiple times. Does NOT drop or modify existing columns.
-- Run this script manually against the production database after deploying the code.
-- =============================================================================

-- 1. Create ImportBatch tracking table
CREATE TABLE IF NOT EXISTS "ImportBatch" (
    "id"            SERIAL PRIMARY KEY,
    "moduleName"    VARCHAR(100) NOT NULL,
    "totalRecords"  INTEGER      NOT NULL DEFAULT 0,
    "successCount"  INTEGER      NOT NULL DEFAULT 0,
    "failedCount"   INTEGER      NOT NULL DEFAULT 0,
    "skippedCount"  INTEGER      NOT NULL DEFAULT 0,
    "importedById"  INTEGER,
    "status"        VARCHAR(50)  NOT NULL DEFAULT 'pending',
    "notes"         TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportBatch_importedById_fkey"
        FOREIGN KEY ("importedById") REFERENCES "User"("id") ON DELETE SET NULL
);

-- Indexes for ImportBatch
CREATE INDEX IF NOT EXISTS "ImportBatch_importedById_idx" ON "ImportBatch" ("importedById");
CREATE INDEX IF NOT EXISTS "ImportBatch_moduleName_idx"   ON "ImportBatch" ("moduleName");
CREATE INDEX IF NOT EXISTS "ImportBatch_status_idx"       ON "ImportBatch" ("status");

-- 2. Add importBatchId column to Patient (nullable, no CASCADE)
ALTER TABLE "Patient"
    ADD COLUMN IF NOT EXISTS "importBatchId" INTEGER;

ALTER TABLE "Patient"
    DROP CONSTRAINT IF EXISTS "Patient_importBatchId_fkey";

ALTER TABLE "Patient"
    ADD CONSTRAINT "Patient_importBatchId_fkey"
    FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "Patient_importBatchId_idx" ON "Patient" ("importBatchId");

-- 3. Add importBatchId column to Medicine (nullable, no CASCADE)
ALTER TABLE "Medicine"
    ADD COLUMN IF NOT EXISTS "importBatchId" INTEGER;

ALTER TABLE "Medicine"
    DROP CONSTRAINT IF EXISTS "Medicine_importBatchId_fkey";

ALTER TABLE "Medicine"
    ADD CONSTRAINT "Medicine_importBatchId_fkey"
    FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "Medicine_importBatchId_idx" ON "Medicine" ("importBatchId");

-- 4. Add importBatchId column to Prisoner (nullable, no CASCADE)
ALTER TABLE "Prisoner"
    ADD COLUMN IF NOT EXISTS "importBatchId" INTEGER;

ALTER TABLE "Prisoner"
    DROP CONSTRAINT IF EXISTS "Prisoner_importBatchId_fkey";

ALTER TABLE "Prisoner"
    ADD CONSTRAINT "Prisoner_importBatchId_fkey"
    FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "Prisoner_importBatchId_idx" ON "Prisoner" ("importBatchId");

-- =============================================================================
-- Instructions:
--   Run this script ONCE against the live PostgreSQL database:
--   psql $DATABASE_URL -f prisma/manual/create-import-tables.sql
--
--   Alternatively, use Prisma Studio or any PostgreSQL client.
--   The script is idempotent — safe to run multiple times.
-- =============================================================================
