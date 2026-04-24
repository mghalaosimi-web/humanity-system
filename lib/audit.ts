import type { AuthSession } from "@/types/auth";
import type { AuditAction, AuditLogEntry } from "@/types/audit";

const AUDIT_STORAGE_KEY = "humanity-system.audit-log";
const AUDIT_EVENT = "humanity-system:audit-change";

type AuditInput = {
  action: AuditAction;
  module: string;
  entityType?: string;
  entityId?: number | string;
  entityName?: string;
  actor?: AuthSession | null;
  details: string;
  isEmergency?: boolean;
};

export function readAuditLog() {
  if (typeof window === "undefined") {
    return [];
  }

  const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as AuditLogEntry[];
  } catch {
    window.localStorage.removeItem(AUDIT_STORAGE_KEY);
    return [];
  }
}

export function writeAuditLog(entries: AuditLogEntry[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(entries.slice(0, 300)));
  window.dispatchEvent(new Event(AUDIT_EVENT));
}

export function addAuditEntry(input: AuditInput) {
  if (typeof window === "undefined") {
    return;
  }

  const entry: AuditLogEntry = {
    id: Date.now(),
    action: input.action,
    module: input.module,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName,
    actorId: input.actor?.id,
    actorName: input.actor?.name ?? "مستخدم غير معروف",
    actorRole: input.actor?.role,
    details: input.details,
    isEmergency: input.isEmergency ?? false,
    createdAt: new Date().toISOString(),
  };

  writeAuditLog([entry, ...readAuditLog()]);

  void fetch("/api/audit-logs", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(entry),
  }).catch(() => undefined);
}

export function subscribeToAuditLog(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleChange = () => onChange();
  window.addEventListener("storage", handleChange);
  window.addEventListener(AUDIT_EVENT, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(AUDIT_EVENT, handleChange);
  };
}
