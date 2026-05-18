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

// WebAuthn specific audit action constants
export const WEB_AUTHN_AUDIT_ACTIONS = {
  REGISTER: "webauthn.register",
  REGISTER_FAILED: "webauthn.register.failed",
  LOGIN: "webauthn.login",
  LOGIN_FAILED: "webauthn.login.failed",
  REVOKE: "webauthn.revoke",
  TRUST_ADD: "webauthn.trust.add",
  TRUST_REMOVE: "webauthn.trust.remove",
} as const;

export type WebAuthnAuditAction = (typeof WEB_AUTHN_AUDIT_ACTIONS)[keyof typeof WEB_AUTHN_AUDIT_ACTIONS];

