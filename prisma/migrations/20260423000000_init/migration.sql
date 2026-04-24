-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "role" TEXT NOT NULL,
    "branch" TEXT NOT NULL DEFAULT '',
    "department" TEXT NOT NULL DEFAULT '',
    "employmentStatus" TEXT NOT NULL DEFAULT 'على رأس العمل',
    "accountStatus" TEXT NOT NULL DEFAULT 'نشط',
    "phoneVerified" BOOLEAN NOT NULL DEFAULT true,
    "firstLoginCompleted" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "approvalNotes" TEXT,
    "notes" TEXT,
    "verificationCode" TEXT,
    "lastLoginAt" DATETIME,
    "profileImageUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Case" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "caseNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "caseType" TEXT NOT NULL,
    "hospital" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "approvedType" TEXT NOT NULL,
    "approvedAmount" REAL NOT NULL DEFAULT 0,
    "usedAmount" REAL NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "profileImageUrl" TEXT,
    "isPrisoner" BOOLEAN NOT NULL DEFAULT false,
    "prisonName" TEXT,
    "prisonCity" TEXT,
    "authority" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Prisoner" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "profileImageUrl" TEXT,
    "prisonerNumber" TEXT NOT NULL DEFAULT '',
    "prisonName" TEXT NOT NULL,
    "prisonCity" TEXT NOT NULL,
    "authority" TEXT NOT NULL,
    "treatmentReason" TEXT NOT NULL DEFAULT '',
    "hospital" TEXT NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "referredToSanaa" BOOLEAN NOT NULL DEFAULT false,
    "approvedType" TEXT NOT NULL,
    "approvedAmount" REAL NOT NULL DEFAULT 0,
    "usedAmount" REAL NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PharmacyRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "caseId" INTEGER,
    "patient" TEXT NOT NULL,
    "disease" TEXT NOT NULL,
    "medicine" TEXT NOT NULL,
    "price" REAL NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Supply" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "patientName" TEXT NOT NULL,
    "patientSource" TEXT NOT NULL,
    "supplyType" TEXT NOT NULL,
    "supplyName" TEXT NOT NULL,
    "price" REAL NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileKind" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "userId" INTEGER,
    "success" BOOLEAN NOT NULL,
    "reason" TEXT,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeNumber_key" ON "User"("employeeNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Case_caseNumber_key" ON "Case"("caseNumber");
