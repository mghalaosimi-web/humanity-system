import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export async function runPrismaBackup(user: { id: number; name: string; username: string }) {
  const tables = [
    { name: "user", client: prisma.user },
    { name: "session", client: prisma.session },
    { name: "case", client: prisma.case },
    { name: "prisoner", client: prisma.prisoner },
    { name: "pharmacyRecord", client: prisma.pharmacyRecord },
    { name: "supply", client: prisma.supply },
    { name: "attachment", client: prisma.attachment },
    { name: "loginAttempt", client: prisma.loginAttempt },
    { name: "caseApproval", client: prisma.caseApproval },
    { name: "caseExpense", client: prisma.caseExpense },
    { name: "deathExpense", client: prisma.deathExpense },
    { name: "caseDeathSettlement", client: prisma.caseDeathSettlement },
    { name: "hospitalService", client: prisma.hospitalService },
    { name: "dailyCaseReport", client: prisma.dailyCaseReport },
    { name: "employeeAllowance", client: prisma.employeeAllowance },
    { name: "accountingCategory", client: prisma.accountingCategory },
    { name: "foodBasketBeneficiary", client: prisma.foodBasketBeneficiary },
    { name: "foodBasket", client: prisma.foodBasket },
    { name: "foodBasketDistribution", client: prisma.foodBasketDistribution },
    { name: "employeePermission", client: prisma.employeePermission },
    { name: "auditLog", client: prisma.auditLog },
    { name: "systemSettings", client: prisma.systemSettings },
    { name: "patient", client: prisma.patient },
    { name: "disease", client: prisma.disease },
    { name: "service", client: prisma.service },
    { name: "referenceOption", client: prisma.referenceOption },
    { name: "patientCase", client: prisma.patientCase },
    { name: "caseService", client: prisma.caseService },
    { name: "timeline", client: prisma.timeline },
    { name: "patientCaseApproval", client: prisma.patientCaseApproval },
    { name: "patientCaseExpense", client: prisma.patientCaseExpense },
    { name: "medicine", client: prisma.medicine },
    { name: "prescription", client: prisma.prescription },
    { name: "prescriptionItem", client: prisma.prescriptionItem },
    { name: "pharmacyStockMovement", client: prisma.pharmacyStockMovement },
    { name: "treatmentApproval", client: prisma.treatmentApproval },
    { name: "externalTreatmentDispense", client: prisma.externalTreatmentDispense },
    { name: "directPharmacyDispense", client: prisma.directPharmacyDispense },
    { name: "notification", client: prisma.notification },
    { name: "systemSetting", client: prisma.systemSetting },
    { name: "workflowEvent", client: (prisma as any).workflowEvent },
    { name: "conversation", client: (prisma as any).conversation },
    { name: "conversationParticipant", client: (prisma as any).conversationParticipant },
    { name: "message", client: (prisma as any).message },
    { name: "assistantQuery", client: (prisma as any).assistantQuery },
    { name: "approvalRequest", client: (prisma as any).approvalRequest },
    { name: "account", client: (prisma as any).account },
    { name: "costCenter", client: (prisma as any).costCenter },
    { name: "financialTransaction", client: (prisma as any).financialTransaction },
    { name: "prisonerCase", client: (prisma as any).prisonerCase },
    { name: "prisonerTransaction", client: (prisma as any).prisonerTransaction },
    { name: "prisonerAttachment", client: (prisma as any).prisonerAttachment },
    { name: "prisonerLog", client: (prisma as any).prisonerLog },
    { name: "supporter", client: (prisma as any).supporter },
    { name: "supporterContribution", client: (prisma as any).supporterContribution },
    { name: "webAuthnCredential", client: (prisma as any).webAuthnCredential },
    { name: "webAuthnChallenge", client: (prisma as any).webAuthnChallenge },
  ];

  const backupData: Record<string, any> = {};
  const tablesIncluded: string[] = [];
  const errors: Record<string, string> = {};

  for (const table of tables) {
    if (!table.client) {
      errors[table.name] = "Model client is undefined in Prisma";
      continue;
    }
    try {
      const records = await table.client.findMany();
      backupData[table.name] = records;
      tablesIncluded.push(table.name);
    } catch (err: any) {
      console.error(`Error backing up table ${table.name}:`, err);
      errors[table.name] = err.message || String(err);
    }
  }

  const metadata = {
    appName: "humanity-system",
    createdAt: new Date().toISOString(),
    createdBy: user.name || user.username || "System",
    version: "1.0.0",
    tablesIncluded,
    errors: Object.keys(errors).length > 0 ? errors : undefined,
  };

  const fullPayload = {
    metadata,
    data: backupData,
  };

  const backupDir = path.join(process.cwd(), "backups");
  await fs.mkdir(backupDir, { recursive: true });

  const dateStr = new Date().toISOString().replace(/[:.]/g, "-");
  const uniqueId = crypto.randomBytes(4).toString("hex");
  const fileName = `backup-${dateStr}-${uniqueId}.json`;
  const filePath = path.join(backupDir, fileName);

  await fs.writeFile(filePath, JSON.stringify(fullPayload, null, 2), "utf8");

  return {
    success: true,
    fileName,
    filePath,
    metadata,
  };
}
