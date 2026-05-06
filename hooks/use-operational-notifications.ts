"use client";

import { useMemo } from "react";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import {
  useCasesData,
  usePrisonersData,
  useSuppliesData,
  useUsersData,
} from "@/hooks/use-system-data";
import { getCaseFinancialStatus } from "@/lib/cases";
import { ACCOUNT_STATUSES } from "@/types/auth";
import { CASE_TYPES, FINANCIAL_STATUSES } from "@/types/case";

export function useOperationalNotifications() {
  const { records: cases } = useCasesData();
  const { records: prisoners } = usePrisonersData();
  const { records: supplies } = useSuppliesData();
  const { records: attachments } = useAttachmentsData();
  const { records: users } = useUsersData();
  const isPrisonerEndingSoon = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("ط§ط¹طھظ…ط§ط¯ ظ…ظپطھظˆط­") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8;

  const items = useMemo(() => {
    return [
      ...cases
        .filter(
          (item) =>
            item.caseType === CASE_TYPES[3] || getCaseFinancialStatus(item) === FINANCIAL_STATUSES[2],
        )
        .slice(0, 3)
        .map((item) => ({
          id: `case-${item.id}`,
          title: item.name,
          description: `${item.caseType} - ${item.hospital}`,
          tone: item.caseType === CASE_TYPES[3] ? "danger" : "warning",
        })),
      ...prisoners
        .filter(
          (item) =>
            item.referredToSanaa ||
            isPrisonerEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType),
        )
        .slice(0, 3)
        .map((item) => ({
          id: `prisoner-${item.id}`,
          title: item.name,
          description: item.referredToSanaa
            ? "ظ…ط­ظˆظ„ ط¥ظ„ظ‰ طµظ†ط¹ط§ط، ظˆظٹط­طھط§ط¬ ظ…طھط§ط¨ط¹ط©"
            : "ط§ط¹طھظ…ط§ط¯ظ‡ ط§ظ„ظ…ط§ظ„ظٹ ظ‚ط±ظٹط¨ ظ…ظ† ط§ظ„ط§ظ†طھظ‡ط§ط،",
          tone: item.referredToSanaa ? "info" : "warning",
        })),
      ...attachments.slice(0, 2).map((item) => ({
        id: `attachment-${item.id}`,
        title: item.title,
        description: `طھظ… ط±ظپط¹ ظ…ط±ظپظ‚ ط·ط¨ظٹ ط¬ط¯ظٹط¯: ${item.fileName}`,
        tone: "info" as const,
      })),
      ...supplies
        .filter((item) => item.price >= 50000)
        .slice(0, 2)
        .map((item) => ({
          id: `supply-${item.id}`,
          title: item.supplyName,
          description: `ظ…ط³طھظ„ط²ظ… ط¹ط§ظ„ظٹ ط§ظ„طھظƒظ„ظپط© ظ„ظ„ظ…ط±ظٹط¶ ${item.patientName}`,
          tone: "warning" as const,
        })),
      ...users
        .filter((item) => item.accountStatus === ACCOUNT_STATUSES[2])
        .slice(0, 2)
        .map((item) => ({
          id: `user-${item.id}`,
          title: item.name,
          description: `ط­ط³ط§ط¨ ظ…ظˆط¸ظپ ط¬ط¯ظٹط¯ ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¥ط¯ط§ط±ظٹ ظپظٹ ظپط±ط¹ ${item.branch || "ط؛ظٹط± ظ…ط­ط¯ط¯"}`,
          tone: "info" as const,
        })),
    ].slice(0, 8);
  }, [attachments, cases, prisoners, supplies, users]);

  return { items, unreadCount: items.length };
}

