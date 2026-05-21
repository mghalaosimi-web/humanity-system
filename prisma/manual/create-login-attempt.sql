CREATE TABLE IF NOT EXISTS "LoginAttempt" (
    "id" SERIAL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "userId" INTEGER NULL,
    "success" BOOLEAN NOT NULL,
    "reason" TEXT NULL,
    "ipAddress" TEXT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "LoginAttempt_username_createdAt_idx"
ON "LoginAttempt" ("username", "createdAt");

CREATE INDEX IF NOT EXISTS "LoginAttempt_userId_createdAt_idx"
ON "LoginAttempt" ("userId", "createdAt");
