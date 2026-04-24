import { prisma } from "@/lib/prisma";
import { mapAuditLogPayload, mapDbAuditLog } from "@/lib/db-mappers";
import type { AuditAction, AuditLogEntry } from "@/types/audit";
import type { AuthSession } from "@/types/auth";

type CreateAuditLogInput = {
  action: AuditAction;
  module: string;
  entityType?: string;
  entityId?: number | string;
  entityName?: string;
  actor?: AuthSession | null | { id?: number; name?: string; role?: string };
  details: string;
  isEmergency?: boolean;
};

export async function createAuditLog(input: CreateAuditLogInput) {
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
    isEmergency: input.isEmergency ?? false,
  });

  const record = await prisma.auditLog.create({
    data: payload,
  });

  return mapDbAuditLog(record);
}

export async function listAuditLogs(limit = 250): Promise<AuditLogEntry[]> {
  const records = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return records.map(mapDbAuditLog);
}
