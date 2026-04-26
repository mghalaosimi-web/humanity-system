-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "employeeNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "role" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "branch" TEXT NOT NULL DEFAULT '',
    "department" TEXT NOT NULL DEFAULT '',
    "employmentStatus" TEXT NOT NULL DEFAULT 'ط¹ظ„ظ‰ ط±ط£ط³ ط§ظ„ط¹ظ…ظ„',
    "accountStatus" TEXT NOT NULL DEFAULT 'ظ†ط´ط·',
    "phoneVerified" BOOLEAN NOT NULL DEFAULT true,
    "firstLoginCompleted" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "approvalNotes" TEXT,
    "notes" TEXT,
    "verificationCode" TEXT,
    "lastLoginAt" TIMESTAMP(3),
    "profileImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Case" (
    "id" SERIAL NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "caseType" TEXT NOT NULL,
    "hospital" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "approvedType" TEXT NOT NULL,
    "approvedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "usedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "profileImageUrl" TEXT,
    "beneficiaryStatus" TEXT NOT NULL DEFAULT 'ظ†ط´ط·',
    "deathDate" TIMESTAMP(3),
    "deathNotes" TEXT,
    "isPrisoner" BOOLEAN NOT NULL DEFAULT false,
    "prisonName" TEXT,
    "prisonCity" TEXT,
    "authority" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prisoner" (
    "id" SERIAL NOT NULL,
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
    "approvedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "usedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prisoner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PharmacyRecord" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER,
    "patient" TEXT NOT NULL,
    "disease" TEXT NOT NULL,
    "medicine" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "sourceType" TEXT NOT NULL DEFAULT 'outside',
    "providerName" TEXT NOT NULL DEFAULT '',
    "prescriptionImageUrl" TEXT,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PharmacyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supply" (
    "id" SERIAL NOT NULL,
    "patientName" TEXT NOT NULL,
    "patientSource" TEXT NOT NULL,
    "supplyType" TEXT NOT NULL,
    "supplyName" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" SERIAL NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileKind" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "userId" INTEGER,
    "success" BOOLEAN NOT NULL,
    "reason" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseApproval" (
    "id" SERIAL NOT NULL,
    "approvalNumber" TEXT NOT NULL,
    "caseId" INTEGER NOT NULL,
    "approvalType" TEXT NOT NULL,
    "amount" DOUBLE PRECISION,
    "daysCount" INTEGER,
    "coveredItems" TEXT NOT NULL DEFAULT '',
    "hasFinancialCap" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'ظ†ط´ط·',
    "approvedById" INTEGER,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseExpense" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "expenseType" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recipient" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "spentById" INTEGER,
    "sourceType" TEXT NOT NULL DEFAULT 'manual',
    "hospitalServiceId" INTEGER,
    "serviceName" TEXT,
    "isInternalService" BOOLEAN NOT NULL DEFAULT false,
    "beforeDiscount" DOUBLE PRECISION,
    "discountPercent" DOUBLE PRECISION,
    "afterDiscount" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeathExpense" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "expenseType" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeathExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseDeathSettlement" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "targetCaseId" INTEGER,
    "actionType" TEXT NOT NULL DEFAULT 'return_to_fund',
    "remainingBeforeDeath" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deathExpensesTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "surplusAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "deficitAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseDeathSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HospitalService" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT NOT NULL DEFAULT '',
    "basePrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "allowDiscount" BOOLEAN NOT NULL DEFAULT true,
    "discountPercent" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "discountedPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HospitalService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyCaseReport" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "visitDate" TIMESTAMP(3) NOT NULL,
    "patientStatus" TEXT NOT NULL DEFAULT '',
    "completedActions" TEXT NOT NULL DEFAULT '',
    "newTreatments" TEXT NOT NULL DEFAULT '',
    "newCosts" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "authorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyCaseReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeAllowance" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "allowanceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL DEFAULT '',
    "allowanceType" TEXT NOT NULL DEFAULT '',
    "approvedById" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeAllowance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountingCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountingCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodBasketBeneficiary" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "governorate" TEXT NOT NULL DEFAULT '',
    "area" TEXT NOT NULL DEFAULT '',
    "socialStatus" TEXT NOT NULL DEFAULT '',
    "familySize" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT NOT NULL DEFAULT '',
    "profileImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodBasketBeneficiary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodBasket" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "contents" TEXT NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalPrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "transportCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storageCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "purchaseCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "supportCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "distributionCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'ظ…طھط§ط­ط©',
    "accountingCategoryId" INTEGER,
    "preparedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodBasket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodBasketDistribution" (
    "id" SERIAL NOT NULL,
    "beneficiaryId" INTEGER NOT NULL,
    "basketId" INTEGER NOT NULL,
    "responsibleEmployeeId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "totalCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "transportCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "storageCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "purchaseCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "supportCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "distributionDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "distributionStatus" TEXT NOT NULL DEFAULT 'ظ…ظˆط²ط¹ط©',
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodBasketDistribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeePermission" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "module" TEXT NOT NULL,
    "canRead" BOOLEAN NOT NULL DEFAULT true,
    "canCreate" BOOLEAN NOT NULL DEFAULT false,
    "canUpdate" BOOLEAN NOT NULL DEFAULT false,
    "canDelete" BOOLEAN NOT NULL DEFAULT false,
    "canApprove" BOOLEAN NOT NULL DEFAULT false,
    "canExport" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeePermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "entityName" TEXT,
    "actorId" INTEGER,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT,
    "details" TEXT NOT NULL,
    "isEmergency" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "systemName" TEXT NOT NULL DEFAULT 'نظام المؤسسة الإنسانية',
    "managerName" TEXT NOT NULL DEFAULT 'محمد غالب العصيمي',
    "mainHospital" TEXT NOT NULL DEFAULT 'هيئة المستشفى الجمهوري بحجة',
    "defaultDiscountPercent" DOUBLE PRECISION NOT NULL DEFAULT 30,
    "organizationName" TEXT NOT NULL DEFAULT 'المؤسسة الإنسانية',
    "defaultGovernorate" TEXT NOT NULL DEFAULT 'حجة',
    "enabledModules" TEXT NOT NULL DEFAULT '{}',
    "generalSettings" TEXT NOT NULL DEFAULT '{}',
    "emergencyCodeHash" TEXT,
    "emergencyModeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "emergencyModeExpiresAt" TIMESTAMP(3),
    "emergencyActivatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeNumber_key" ON "User"("employeeNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Case_caseNumber_key" ON "Case"("caseNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CaseApproval_approvalNumber_key" ON "CaseApproval"("approvalNumber");

-- CreateIndex
CREATE UNIQUE INDEX "AccountingCategory_name_key" ON "AccountingCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeePermission_userId_module_key" ON "EmployeePermission"("userId", "module");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseApproval" ADD CONSTRAINT "CaseApproval_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseApproval" ADD CONSTRAINT "CaseApproval_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseExpense" ADD CONSTRAINT "CaseExpense_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseExpense" ADD CONSTRAINT "CaseExpense_spentById_fkey" FOREIGN KEY ("spentById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseExpense" ADD CONSTRAINT "CaseExpense_hospitalServiceId_fkey" FOREIGN KEY ("hospitalServiceId") REFERENCES "HospitalService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeathExpense" ADD CONSTRAINT "DeathExpense_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseDeathSettlement" ADD CONSTRAINT "CaseDeathSettlement_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseDeathSettlement" ADD CONSTRAINT "CaseDeathSettlement_targetCaseId_fkey" FOREIGN KEY ("targetCaseId") REFERENCES "Case"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CaseDeathSettlement" ADD CONSTRAINT "CaseDeathSettlement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyCaseReport" ADD CONSTRAINT "DailyCaseReport_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyCaseReport" ADD CONSTRAINT "DailyCaseReport_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAllowance" ADD CONSTRAINT "EmployeeAllowance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAllowance" ADD CONSTRAINT "EmployeeAllowance_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodBasket" ADD CONSTRAINT "FoodBasket_accountingCategoryId_fkey" FOREIGN KEY ("accountingCategoryId") REFERENCES "AccountingCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodBasket" ADD CONSTRAINT "FoodBasket_preparedById_fkey" FOREIGN KEY ("preparedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodBasketDistribution" ADD CONSTRAINT "FoodBasketDistribution_beneficiaryId_fkey" FOREIGN KEY ("beneficiaryId") REFERENCES "FoodBasketBeneficiary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodBasketDistribution" ADD CONSTRAINT "FoodBasketDistribution_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "FoodBasket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodBasketDistribution" ADD CONSTRAINT "FoodBasketDistribution_responsibleEmployeeId_fkey" FOREIGN KEY ("responsibleEmployeeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePermission" ADD CONSTRAINT "EmployeePermission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemSettings" ADD CONSTRAINT "SystemSettings_emergencyActivatedById_fkey" FOREIGN KEY ("emergencyActivatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
