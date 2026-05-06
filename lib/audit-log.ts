import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { createRoleNotification } from "@/lib/services/notifications";

export type AuditAction = 
  | "CREATE" | "UPDATE" | "DELETE" | "APPROVE" | "REJECT" 
  | "LOGIN" | "LOGOUT" | "VIEW" | "EXPORT" 
  | "SETTINGS_CHANGE" | "EMERGENCY_ACCESS";

export type AuditModule = 
  | "patients" | "cases" | "finance" | "pharmacy" 
  | "services" | "notifications" | "reports" 
  | "settings" | "users" | "system";

interface AuditLogOptions {
  action: AuditAction;
  module: AuditModule;
  entityId?: string | number;
  entityName?: string;
  oldValues?: any;
  newValues?: any;
  description?: string;
  userId?: number;
  userName?: string;
  ipAddress?: string;
  userAgent?: string;
}

// Helper to sanitize passwords and secrets before saving
function sanitizeValues(values: any): any {
  if (!values) return null;
  const sanitized = { ...values };
  const sensitiveKeys = ["password", "token", "secret", "apiKey"];
  for (const key of Object.keys(sanitized)) {
    if (sensitiveKeys.includes(key.toLowerCase())) {
      sanitized[key] = "***REDACTED***";
    } else if (typeof sanitized[key] === "object") {
      sanitized[key] = sanitizeValues(sanitized[key]);
    }
  }
  return sanitized;
}

export async function createAuditLog(options: AuditLogOptions) {
  try {
    const isEnabled = await getSetting("enable_audit_log", true);
    if (!isEnabled && options.action !== "EMERGENCY_ACCESS") return null;

    const oldValuesJson = options.oldValues ? JSON.stringify(sanitizeValues(options.oldValues)) : null;
    const newValuesJson = options.newValues ? JSON.stringify(sanitizeValues(options.newValues)) : null;

    const log = await prisma.auditLog.create({
      data: {
        action: options.action,
        module: options.module,
        entityId: options.entityId?.toString(),
        entityName: options.entityName,
        oldValues: oldValuesJson,
        newValues: newValuesJson,
        details: options.description ?? "",
        actorId: options.userId,
        actorName: options.userName ?? "النظام",
        ipAddress: options.ipAddress,
        userAgent: options.userAgent,
        isEmergency: options.action === "EMERGENCY_ACCESS",
      }
    });

    // Automatically trigger notification for very sensitive actions
    const sensitiveActions = ["EMERGENCY_ACCESS", "SETTINGS_CHANGE", "DELETE"];
    if (sensitiveActions.includes(options.action)) {
      await createRoleNotification("manager", {
        title: "إجراء حساس في النظام",
        message: `تم تنفيذ إجراء: ${options.action} على وحدة ${options.module} بواسطة ${options.userName || 'النظام'}.`,
        type: "warning",
        module: "system",
        priority: "high",
        createdById: options.userId
      });
    }

    return log;
  } catch (error) {
    console.error("Failed to create audit log:", error);
    return null;
  }
}

// Helpers
export const logCreate = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "CREATE" });
export const logUpdate = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "UPDATE" });
export const logDelete = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "DELETE" });
export const logApprove = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "APPROVE" });
export const logLogin = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "LOGIN" });
export const logLogout = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "LOGOUT" });
export const logSettingsChange = (opts: Omit<AuditLogOptions, "action">) => createAuditLog({ ...opts, action: "SETTINGS_CHANGE" });
