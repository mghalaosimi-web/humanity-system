export const ACCOUNT_STATUS_VALUES = {
  active: "نشط",
  suspended: "موقوف",
  pending: "بانتظار التفعيل",
  locked: "مقفل مؤقتًا",
  rejected: "مرفوض",
  waitingManager: "بانتظار موافقة مدير النظام",
  waitingVerification: "بانتظار التحقق",
  fresh: "جديد",
} as const;

export type AccountStatusKey = keyof typeof ACCOUNT_STATUS_VALUES;

export function mapStatusKeyToValue(key?: string | null) {
  if (!key) {
    return ACCOUNT_STATUS_VALUES.pending;
  }

  switch (key) {
    case "active":
      return ACCOUNT_STATUS_VALUES.active;
    case "suspended":
      return ACCOUNT_STATUS_VALUES.suspended;
    case "pending":
      return ACCOUNT_STATUS_VALUES.pending;
    case "locked":
      return ACCOUNT_STATUS_VALUES.locked;
    default:
      return key;
  }
}

export function getAccountStatusKey(value?: string | null): AccountStatusKey | "unknown" {
  const normalized = value || "";
  if (normalized === ACCOUNT_STATUS_VALUES.active) return "active";
  if (normalized === ACCOUNT_STATUS_VALUES.suspended) return "suspended";
  if (normalized === ACCOUNT_STATUS_VALUES.pending) return "pending";
  if (normalized === ACCOUNT_STATUS_VALUES.locked) return "locked";
  if (normalized === ACCOUNT_STATUS_VALUES.rejected) return "rejected";
  if (normalized === ACCOUNT_STATUS_VALUES.waitingManager) return "waitingManager";
  if (normalized === ACCOUNT_STATUS_VALUES.waitingVerification) return "waitingVerification";
  if (normalized === ACCOUNT_STATUS_VALUES.fresh) return "fresh";
  return "unknown";
}

export function isSuspendedStatus(value?: string | null) {
  return getAccountStatusKey(value) === "suspended";
}

export function isLockedStatus(value?: string | null) {
  return getAccountStatusKey(value) === "locked";
}

export function isPendingStatus(value?: string | null) {
  const key = getAccountStatusKey(value);
  return key === "pending" || key === "waitingManager" || key === "waitingVerification" || key === "fresh";
}
