-- Additive SQL script to create WebAuthnCredential and WebAuthnChallenge tables safely.
-- Strictly CREATE TABLE IF NOT EXISTS and CREATE INDEX IF NOT EXISTS only.

-- 1. Create WebAuthnCredential table if not exists
CREATE TABLE IF NOT EXISTS "WebAuthnCredential" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "credentialId" VARCHAR(255) NOT NULL,
    "publicKey" TEXT NOT NULL,
    "transports" TEXT,
    "attestationType" TEXT,
    "signCount" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "revoked" BOOLEAN NOT NULL DEFAULT FALSE,
    "deviceMeta" TEXT,
    "trusted" BOOLEAN NOT NULL DEFAULT FALSE,
    "trustedExpiresAt" TIMESTAMP(3),
    CONSTRAINT "WebAuthnCredential_credentialId_key" UNIQUE ("credentialId"),
    CONSTRAINT "WebAuthnCredential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE
);

-- Indexes for WebAuthnCredential
CREATE INDEX IF NOT EXISTS "WebAuthnCredential_userId_idx" ON "WebAuthnCredential" ("userId");
CREATE INDEX IF NOT EXISTS "WebAuthnCredential_revoked_idx" ON "WebAuthnCredential" ("revoked");

-- 2. Create WebAuthnChallenge table if not exists
CREATE TABLE IF NOT EXISTS "WebAuthnChallenge" (
    "id" SERIAL PRIMARY KEY,
    "challenge" VARCHAR(255) NOT NULL,
    "purpose" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebAuthnChallenge_challenge_key" UNIQUE ("challenge"),
    CONSTRAINT "WebAuthnChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL
);

-- Indexes for WebAuthnChallenge
CREATE INDEX IF NOT EXISTS "WebAuthnChallenge_expiresAt_idx" ON "WebAuthnChallenge" ("expiresAt");
CREATE INDEX IF NOT EXISTS "WebAuthnChallenge_userId_idx" ON "WebAuthnChallenge" ("userId");
