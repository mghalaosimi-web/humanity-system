import type { PrisonerRecord } from "@/types/prisoner";

export const ATTACHMENT_TYPES = [
  "ط­ظƒظ… ظ‚ط¶ط§ط¦ظٹ",
  "طھظ‚ط±ظٹط± ط·ط¨ظٹ",
  "ظ…ط³طھظ†ط¯ ظ…ط§ظ„ظٹ",
  "ظ‡ظˆظٹط© ط´ط®طµظٹط©",
  "ط£ط®ط±ظ‰",
];

export const SUPPORTER_TYPES = ["ظپط±ط¯", "ط¬ظ‡ط©", "ظ…ط­ط³ظ†"];

function isOpenApproval(prisoner: PrisonerRecord) {
  return prisoner.approvedType.includes("ظ…ظپطھظˆط­");
}

export function getPrisonerRemainingAmount(prisoner: PrisonerRecord) {
  if (isOpenApproval(prisoner)) {
    return null;
  }

  return Math.max(prisoner.approvedAmount - prisoner.usedAmount, 0);
}

export function getPrisonerFinancialStatus(prisoner: PrisonerRecord) {
  if (isOpenApproval(prisoner)) {
    return "ظ†ط´ط·";
  }

  if (prisoner.usedAmount >= prisoner.approvedAmount) {
    return "ظ…ظ†طھظ‡ظٹ";
  }

  if (prisoner.usedAmount >= prisoner.approvedAmount * 0.8) {
    return "ظ‚ط§ط±ط¨ ط¹ظ„ظ‰ ط§ظ„ط§ظ†طھظ‡ط§ط،";
  }

  return "ظ†ط´ط·";
}

export function getPrisonerStatusTone(status: string) {
  if (status === "ظ…ظ†طھظ‡ظٹ") {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }

  if (status === "ظ‚ط§ط±ط¨ ط¹ظ„ظ‰ ط§ظ„ط§ظ†طھظ‡ط§ط،") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }

  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
}

export function getPrisonerStatusBadge(status: string) {
  return getPrisonerStatusTone(status);
}
