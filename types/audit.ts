export type AuditAction =
  | "إضافة"
  | "تعديل"
  | "حذف"
  | "اعتماد"
  | "دخول"
  | "خروج"
  | "دخول طوارئ"
  | "رفض وصول"
  | string;

export interface AuditLogEntry {
  id: number;
  action: AuditAction;
  module: string;
  entityType?: string;
  entityId?: number | string;
  entityName?: string;
  actorId?: number;
  actorName: string;
  actorRole?: string;
  details: string;
  isEmergency?: boolean;
  createdAt: string;
}
