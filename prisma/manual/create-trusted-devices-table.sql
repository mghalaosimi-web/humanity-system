-- Trusted Devices foundation for PostgreSQL
-- Additive only: creates TrustedDevice and adds optional deviceId to Session.

ALTER TABLE "Session"
ADD COLUMN IF NOT EXISTS "deviceId" TEXT;

CREATE TABLE IF NOT EXISTS "TrustedDevice" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "deviceName" TEXT NOT NULL,
    "browser" TEXT,
    "os" TEXT,
    "ipAddress" TEXT,
    "trusted" BOOLEAN NOT NULL DEFAULT false,
    "passkeyBound" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrustedDevice_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TrustedDevice_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Session_deviceId_idx" ON "Session"("deviceId");
CREATE INDEX IF NOT EXISTS "TrustedDevice_userId_idx" ON "TrustedDevice"("userId");
CREATE INDEX IF NOT EXISTS "TrustedDevice_deviceId_idx" ON "TrustedDevice"("deviceId");
CREATE INDEX IF NOT EXISTS "TrustedDevice_revokedAt_idx" ON "TrustedDevice"("revokedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "TrustedDevice_userId_deviceId_key"
ON "TrustedDevice"("userId", "deviceId");
