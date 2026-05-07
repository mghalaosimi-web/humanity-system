import type { PrisonerRecord } from "@/types/prisoner";

export const ATTACHMENT_TYPES = [
  "حكم قضائي",
  "تقرير طبي",
  "مستند مالي",
  "هوية شخصية",
  "أخرى",
];

export const SUPPORTER_TYPES = ["فرد", "جهة", "محسن"];

function isOpenApproval(prisoner: PrisonerRecord) {
  return prisoner.approvedType.includes("مفتوح");
}

export function getPrisonerRemainingAmount(prisoner: PrisonerRecord) {
  if (isOpenApproval(prisoner)) {
    return null;
  }

  return Math.max(prisoner.approvedAmount - prisoner.usedAmount, 0);
}

export function getPrisonerFinancialStatus(prisoner: PrisonerRecord) {
  if (isOpenApproval(prisoner)) {
    return "نشط";
  }

  if (prisoner.usedAmount >= prisoner.approvedAmount) {
    return "منتهي";
  }

  if (prisoner.usedAmount >= prisoner.approvedAmount * 0.8) {
    return "قارب على الانتهاء";
  }

  return "نشط";
}

export function getPrisonerStatusTone(status: string) {
  if (status === "منتهي") {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }

  if (status === "قارب على الانتهاء") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }

  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
}

export function getPrisonerStatusBadge(status: string) {
  return getPrisonerStatusTone(status);
}
