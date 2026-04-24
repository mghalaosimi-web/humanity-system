import type { CaseRecord, FinancialStatus } from "@/types/case";

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE").format(value);
}

function isOpenApproval(caseItem: CaseRecord) {
  return caseItem.approvedType.includes("مفتوح");
}

export function getCaseRemainingAmount(caseItem: CaseRecord) {
  if (isOpenApproval(caseItem)) {
    return null;
  }

  return Math.max(caseItem.approvedAmount - caseItem.usedAmount, 0);
}

export function getCaseFinancialStatus(caseItem: CaseRecord): FinancialStatus {
  if (isOpenApproval(caseItem)) {
    return "مفتوح";
  }

  if (caseItem.approvedAmount <= 0) {
    return "نشط";
  }

  if (caseItem.usedAmount >= caseItem.approvedAmount) {
    return "منتهي";
  }

  if (caseItem.usedAmount >= caseItem.approvedAmount * 0.8) {
    return "قارب على الانتهاء";
  }

  return "نشط";
}

export function getFinancialStatusTone(status: FinancialStatus) {
  switch (status) {
    case "منتهي":
      return "border-rose-500/30 bg-rose-500/10 text-rose-300";
    case "قارب على الانتهاء":
      return "border-amber-500/30 bg-amber-500/10 text-amber-300";
    case "مفتوح":
      return "border-sky-500/30 bg-sky-500/10 text-sky-300";
    default:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }
}

export function getUtilizationPercentage(caseItem: CaseRecord) {
  if (isOpenApproval(caseItem) || caseItem.approvedAmount <= 0) {
    return null;
  }

  return Math.min(Math.round((caseItem.usedAmount / caseItem.approvedAmount) * 100), 100);
}

export function isRepublicHospital(caseItem: CaseRecord) {
  return caseItem.hospital.includes("الجمهوري") || caseItem.hospital.includes("حجة");
}

export function isSanaaReferral(caseItem: CaseRecord) {
  return caseItem.hospital.includes("صنعاء");
}
