"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useAuditLog } from "@/hooks/use-audit-log";
import {
  useCasesData,
  usePrisonersData,
  useSuppliesData,
  useUsersData,
} from "@/hooks/use-system-data";
import {
  applyNotificationState,
  deleteNotification,
  markNotificationRead,
  readNotificationsMeta,
  subscribeToNotifications,
} from "@/lib/notifications";
import { getCaseFinancialStatus } from "@/lib/cases";
import type { AppNotification } from "@/types/notification";

function getNotificationsSnapshot() {
  const meta = readNotificationsMeta();
  return JSON.stringify({
    readIds: meta.readIds,
    hiddenIds: meta.hiddenIds,
  });
}

export function useNotifications() {
  const { records: cases } = useCasesData();
  const { records: prisoners } = usePrisonersData();
  const { records: supplies } = useSuppliesData();
  const { records: users } = useUsersData();
  const { records: attachments } = useAttachmentsData();
  const { entries: auditEntries } = useAuditLog();
  const metaSnapshot = useSyncExternalStore(
    subscribeToNotifications,
    getNotificationsSnapshot,
    getNotificationsSnapshot,
  );

  const items = useMemo(() => {
    void metaSnapshot;

    const caseAttachmentIds = new Set(
      attachments
        .filter((item) => item.entityType === "case")
        .map((item) => item.entityId),
    );
    const prisonerAttachmentIds = new Set(
      attachments
        .filter((item) => item.entityType === "prisoner")
        .map((item) => item.entityId),
    );

    const rawItems: Omit<AppNotification, "status">[] = [
      ...users
        .filter((item) => item.accountStatus === "بانتظار موافقة مدير النظام")
        .map((item) => ({
          id: `employee-pending-${item.id}`,
          title: "حساب موظف بانتظار الموافقة",
          description: `${item.name} في فرع ${item.branch || "غير محدد"} بانتظار اعتماد مدير النظام.`,
          tone: "warning" as const,
          createdAt: item.createdAt,
          href: "/employees",
          source: "system" as const,
        })),
      ...cases
        .filter((item) => getCaseFinancialStatus(item) === "قارب على الانتهاء")
        .map((item) => ({
          id: `case-soon-${item.id}`,
          title: "حالة قاربت على انتهاء الاعتماد",
          description: `${item.name} في ${item.hospital} قاربت على استنفاد الاعتماد المالي.`,
          tone: "warning" as const,
          createdAt: item.createdAt,
          href: "/cases",
          source: "system" as const,
        })),
      ...cases
        .filter((item) => getCaseFinancialStatus(item) === "منتهي")
        .map((item) => ({
          id: `case-ended-${item.id}`,
          title: "حالة منتهية ماليًا",
          description: `${item.name} استنفدت الاعتماد المالي بالكامل وتحتاج قرارًا جديدًا.`,
          tone: "danger" as const,
          createdAt: item.createdAt,
          href: "/finance",
          source: "system" as const,
        })),
      ...prisoners
        .filter((item) => item.referredToSanaa)
        .map((item) => ({
          id: `prisoner-transfer-${item.id}`,
          title: "سجين يحتاج متابعة التحويل",
          description: `${item.name} محول إلى صنعاء ويحتاج متابعة علاجية وإدارية.`,
          tone: "warning" as const,
          createdAt: item.createdAt,
          href: "/prisoners",
          source: "system" as const,
        })),
      ...cases
        .filter((item) => !item.profileImageUrl)
        .slice(0, 5)
        .map((item) => ({
          id: `case-no-image-${item.id}`,
          title: "حالة بدون صورة",
          description: `${item.name} لا تحتوي على صورة تعريفية أو صورة مستفيد.`,
          tone: "info" as const,
          createdAt: item.createdAt,
          href: "/cases",
          source: "system" as const,
        })),
      ...prisoners
        .filter((item) => !item.profileImageUrl || !prisonerAttachmentIds.has(item.id))
        .slice(0, 5)
        .map((item) => ({
          id: `prisoner-missing-data-${item.id}`,
          title: "سجين ببيانات ناقصة",
          description: `${item.name} يحتاج صورة أو مرفقات علاجية أو إدارية مكتملة.`,
          tone: "info" as const,
          createdAt: item.createdAt,
          href: "/prisoners",
          source: "system" as const,
        })),
      ...cases
        .filter((item) => !caseAttachmentIds.has(item.id))
        .slice(0, 5)
        .map((item) => ({
          id: `case-no-attachment-${item.id}`,
          title: "حالة بدون مرفقات",
          description: `${item.name} لا تحتوي على تقارير أو مرفقات داعمة حتى الآن.`,
          tone: "info" as const,
          createdAt: item.createdAt,
          href: "/cases",
          source: "system" as const,
        })),
      ...supplies.slice(0, 5).map((item) => ({
        id: `supply-added-${item.id}`,
        title: "إضافة مستلزم أو عملية",
        description: `تم تسجيل ${item.supplyName} للمستفيد ${item.patientName}.`,
        tone: "success" as const,
        createdAt: item.createdAt,
        href: "/supplies",
        source: "system" as const,
      })),
      ...auditEntries.slice(0, 20).map((entry) => ({
        id: `audit-${entry.id}`,
        title: `${entry.action} - ${entry.module}`,
        description: entry.details,
        tone:
          entry.action === "حذف" || entry.action === "رفض وصول"
            ? ("danger" as const)
            : entry.action === "إضافة"
              ? ("success" as const)
              : ("info" as const),
        createdAt: entry.createdAt,
        href: "/activity",
        source: "activity" as const,
      })),
    ];

    return applyNotificationState(
      rawItems
        .sort((first, second) => +new Date(second.createdAt) - +new Date(first.createdAt))
        .slice(0, 30),
    );
  }, [attachments, auditEntries, cases, metaSnapshot, prisoners, supplies, users]);

  const unreadCount = items.filter((item) => item.status === "جديد").length;

  return {
    items,
    unreadCount,
    latestItems: items.slice(0, 10),
    markAsRead: markNotificationRead,
    removeNotification: deleteNotification,
  };
}
