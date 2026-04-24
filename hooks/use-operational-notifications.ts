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
import { getPrisonerFinancialStatus } from "@/lib/prisoners";

export function useOperationalNotifications() {
  const { records: cases } = useCasesData();
  const { records: prisoners } = usePrisonersData();
  const { records: supplies } = useSuppliesData();
  const { records: attachments } = useAttachmentsData();
  const { records: users } = useUsersData();

  const items = useMemo(() => {
    return [
      ...cases
        .filter(
          (item) =>
            item.caseType === "حالة حرجة" || getCaseFinancialStatus(item) === "منتهي",
        )
        .slice(0, 3)
        .map((item) => ({
          id: `case-${item.id}`,
          title: item.name,
          description: `${item.caseType} - ${item.hospital}`,
          tone: item.caseType === "حالة حرجة" ? "danger" : "warning",
        })),
      ...prisoners
        .filter(
          (item) =>
            item.referredToSanaa ||
            getPrisonerFinancialStatus(item) === "قارب على الانتهاء",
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
        .filter((item) => item.accountStatus === "بانتظار موافقة مدير النظام")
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
