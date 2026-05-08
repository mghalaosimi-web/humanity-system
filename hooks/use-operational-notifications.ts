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
    !approvedType.includes("اعتماد مفتوح") &&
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
            ? "محول إلى صنعاء ويحتاج متابعة"
            : "اعتماده المالي قريب من الانتهاء",
          tone: item.referredToSanaa ? "info" : "warning",
        })),
      ...attachments.slice(0, 2).map((item) => ({
        id: `attachment-${item.id}`,
        title: item.title,
        description: `تم رفع مرفق طبي جديد: ${item.fileName}`,
        tone: "info" as const,
      })),
      ...supplies
        .filter((item) => item.price >= 50000)
        .slice(0, 2)
        .map((item) => ({
          id: `supply-${item.id}`,
          title: item.supplyName,
          description: `مستلزم عالي التكلفة للمريض ${item.patientName}`,
          tone: "warning" as const,
        })),
      ...users
        .filter((item) => item.accountStatus === ACCOUNT_STATUSES[2])
        .slice(0, 2)
        .map((item) => ({
          id: `user-${item.id}`,
          title: item.name,
          description: `حساب موظف جديد بانتظار الاعتماد الإداري في فرع ${item.branch || "غير محدد"}`,
          tone: "info" as const,
        })),
    ].slice(0, 8);
  }, [attachments, cases, prisoners, supplies, users]);

  return { items, unreadCount: items.length };
}


