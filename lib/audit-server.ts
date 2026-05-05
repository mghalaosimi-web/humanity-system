import { prisma } from "@/lib/prisma";
import { mapAuditLogPayload, mapDbAuditLog } from "@/lib/db-mappers";
import type { AuditAction, AuditLogEntry } from "@/types/audit";
import type { AuthSession } from "@/types/auth";

type CreateAuditLogInput = {
  action: AuditAction | string;
  module: string;
  entityType?: string;
  entityId?: number | string;
  entityName?: string;
  actor?: AuthSession | null | { id?: number; name?: string; role?: string };
  details: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  isEmergency?: boolean;
};

// Helper to sanitize passwords and secrets before saving
function sanitizeValues(values: any): any {
  if (!values) return null;
  const sanitized = { ...values };
  const sensitiveKeys = ["password", "token", "secret", "apiKey"];
  for (const key of Object.keys(sanitized)) {
    if (sensitiveKeys.includes(key.toLowerCase())) {
      sanitized[key] = "***REDACTED***";
    } else if (typeof sanitized[key] === "object" && sanitized[key] !== null) {
      sanitized[key] = sanitizeValues(sanitized[key]);
    }
  }
  return sanitized;
}

export async function createAuditLog(input: CreateAuditLogInput) {
  const oldValuesJson = input.oldValues ? JSON.stringify(sanitizeValues(input.oldValues)) : null;
  const newValuesJson = input.newValues ? JSON.stringify(sanitizeValues(input.newValues)) : null;

  const payload = mapAuditLogPayload({
    action: input.action,
    module: input.module,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName,
    actorId: input.actor?.id,
    actorName: input.actor?.name ?? "مستخدم غير معروف",
    actorRole: input.actor?.role,
    details: input.details,
    oldValues: oldValuesJson,
    newValues: newValuesJson,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    isEmergency: input.isEmergency ?? false,
  });

  const record = await prisma.auditLog.create({
    data: payload,
  });

  // Automatically trigger notification for very sensitive actions
  const sensitiveActions = ["EMERGENCY_ACCESS", "SETTINGS_CHANGE", "DELETE"];
  if (sensitiveActions.includes(input.action)) {
    try {
      const { createRoleNotification } = await import("@/lib/services/notifications");
      await createRoleNotification("manager", {
        title: "إجراء حساس في النظام",
        message: `تم تنفيذ إجراء: ${input.action} على وحدة ${input.module} بواسطة ${input.actor?.name || 'مستخدم غير معروف'}. التفاصيل: ${input.details}`,
        type: "warning",
        module: "system",
        priority: "high",
        createdById: input.actor?.id
      });
    } catch (err) {
      console.error("Failed to notify manager of sensitive action:", err);
    }
  }

  return mapDbAuditLog(record);
}

export async function listAuditLogs(limit = 250): Promise<AuditLogEntry[]> {
  const records = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return records.map(mapDbAuditLog);
}
