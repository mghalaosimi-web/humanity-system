import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

// ---------------------------------------------------------------------------
// AES-256-CBC encryption helpers
// ---------------------------------------------------------------------------

const CIPHER_ALGO = "aes-256-cbc";
const KEY_BYTE_LENGTH = 32;
const IV_BYTE_LENGTH = 16;

/**
 * Derive a 32-byte key buffer from the hex env var.
 * Returns null if the key is missing or invalid.
 */
function getEncryptionKey(): Buffer | null {
  const raw = process.env.BACKUP_ENCRYPTION_KEY;
  if (!raw || raw.trim().length === 0) return null;

  try {
    const buf = Buffer.from(raw.trim(), "hex");
    if (buf.length !== KEY_BYTE_LENGTH) {
      console.warn(
        `[backup] BACKUP_ENCRYPTION_KEY is ${buf.length} bytes — expected ${KEY_BYTE_LENGTH}. Encryption disabled.`,
      );
      return null;
    }
    return buf;
  } catch {
    console.warn("[backup] BACKUP_ENCRYPTION_KEY is not valid hex. Encryption disabled.");
    return null;
  }
}

/**
 * Encrypt plaintext using AES-256-CBC.
 * Returns a Buffer whose first 16 bytes are the random IV,
 * followed by the ciphertext.
 */
export function encryptBackup(plaintext: string): Buffer | null {
  const key = getEncryptionKey();
  if (!key) return null;

  const iv = crypto.randomBytes(IV_BYTE_LENGTH);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, encrypted]);
}

/**
 * Decrypt an encrypted backup buffer (IV prepended).
 * Returns decrypted UTF-8 string, or throws on failure.
 */
export function decryptBackup(encryptedBuffer: Buffer): string {
  const key = getEncryptionKey();
  if (!key) throw new Error("BACKUP_ENCRYPTION_KEY is not configured or invalid.");

  const iv = encryptedBuffer.subarray(0, IV_BYTE_LENGTH);
  const ciphertext = encryptedBuffer.subarray(IV_BYTE_LENGTH);
  const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, iv);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function isEncryptionEnabled(): boolean {
  return getEncryptionKey() !== null;
}

// ---------------------------------------------------------------------------
// Main backup runner
// ---------------------------------------------------------------------------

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

  const encrypted = isEncryptionEnabled();

  const metadata = {
    appName: "humanity-system",
    createdAt: new Date().toISOString(),
    createdBy: user.name || user.username || "System",
    version: "2.0.0",
    encrypted,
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

  let fileName: string;
  let filePath: string;

  if (encrypted) {
    // Write encrypted binary file
    fileName = `backup-${dateStr}-${uniqueId}.enc`;
    filePath = path.join(backupDir, fileName);
    const encryptedBuffer = encryptBackup(JSON.stringify(fullPayload, null, 2));
    if (!encryptedBuffer) {
      // Fallback to plaintext if encryption unexpectedly failed
      fileName = `backup-${dateStr}-${uniqueId}.json`;
      filePath = path.join(backupDir, fileName);
      await fs.writeFile(filePath, JSON.stringify(fullPayload, null, 2), "utf8");
    } else {
      await fs.writeFile(filePath, encryptedBuffer);
    }
  } else {
    // Write plaintext JSON
    fileName = `backup-${dateStr}-${uniqueId}.json`;
    filePath = path.join(backupDir, fileName);
    await fs.writeFile(filePath, JSON.stringify(fullPayload, null, 2), "utf8");
  }

  // Optionally mirror to Google Drive (fire and forget — never blocks backup)
  let googleDriveUploaded = false;
  try {
    const { isGoogleDriveConfigured, uploadToGoogleDrive } = await import("@/lib/google-drive");
    if (isGoogleDriveConfigured()) {
      const fileContent = await fs.readFile(filePath);
      const driveResult = await uploadToGoogleDrive(fileName, fileContent);
      googleDriveUploaded = driveResult.success;
    }
  } catch (driveErr) {
    console.warn("[backup] Google Drive upload failed (non-fatal):", driveErr);
  }

  return {
    success: true,
    fileName,
    filePath,
    metadata,
    encrypted,
    googleDriveUploaded,
  };
}
