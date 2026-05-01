import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function getCaseFinancialStatus(caseItem: any) {
  if (caseItem.approvedType === "مفتوح") return "مفتوح";
  if (caseItem.approvedType === "بدون رصيد") return "بدون رصيد";
  const used = caseItem.usedAmount || 0;
  const total = caseItem.approvedAmount || 0;
  if (used >= total) return "منتهي";
  if (total > 0 && used / total >= 0.8) return "قارب على الانتهاء";
  return "نشط";
}

export async function GET(request: NextRequest) {
  // Uses dashboard access guard as notifications span multiple modules
  const actor = await requireApiAccess(request, "dashboard", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const [users, cases, prisoners, supplies, auditEntries, attachments] = await Promise.all([
      prisma.user.findMany({ where: { accountStatus: "بانتظار موافقة مدير النظام" } }),
      prisma.case.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.prisoner.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.supply.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.attachment.findMany({ select: { entityId: true, entityType: true } }),
    ]);

    const caseAttachmentIds = new Set(attachments.filter((a) => a.entityType === "case").map((a) => a.entityId));
    const prisonerAttachmentIds = new Set(attachments.filter((a) => a.entityType === "prisoner").map((a) => a.entityId));

    const rawItems = [
      ...users.map((item) => ({
        id: `employee-pending-${item.id}`,
        title: "حساب موظف بانتظار الموافقة",
        description: `${item.name} في فرع ${item.branch || "غير محدد"} بانتظار اعتماد مدير النظام.`,
        tone: "warning",
        createdAt: item.createdAt.toISOString(),
      })),
      ...cases.filter((item) => getCaseFinancialStatus(item) === "قارب على الانتهاء").map((item) => ({
        id: `case-soon-${item.id}`,
        title: "حالة قاربت على انتهاء الاعتماد",
        description: `${item.name} في ${item.hospital} قاربت على استنفاد الاعتماد المالي.`,
        tone: "warning",
        createdAt: item.createdAt.toISOString(),
      })),
      ...cases.filter((item) => getCaseFinancialStatus(item) === "منتهي").map((item) => ({
        id: `case-ended-${item.id}`,
        title: "حالة منتهية ماليًا",
        description: `${item.name} استنفدت الاعتماد المالي بالكامل وتحتاج قرارًا جديدًا.`,
        tone: "danger",
        createdAt: item.createdAt.toISOString(),
      })),
      ...prisoners.filter((item) => item.referredToSanaa).map((item) => ({
        id: `prisoner-transfer-${item.id}`,
        title: "سجين يحتاج متابعة التحويل",
        description: `${item.name} محول إلى صنعاء ويحتاج متابعة علاجية وإدارية.`,
        tone: "warning",
        createdAt: item.createdAt.toISOString(),
      })),
      ...supplies.map((item) => ({
        id: `supply-added-${item.id}`,
        title: "إضافة مستلزم أو عملية",
        description: `تم تسجيل ${item.supplyName} للمستفيد ${item.patientName}.`,
        tone: "success",
        createdAt: item.createdAt.toISOString(),
      })),
      ...auditEntries.map((entry) => ({
        id: `audit-${entry.id}`,
        title: `${entry.action} - ${entry.module}`,
        description: entry.details,
        tone: entry.action === "حذف" || entry.action === "رفض وصول" ? "danger" : entry.action === "إضافة" ? "success" : "info",
        createdAt: entry.createdAt.toISOString(),
      })),
    ];

    const notifications = rawItems
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30);

    return NextResponse.json({ notifications });
  } catch (error) {
    console.error("Notifications API error:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء تحميل الإشعارات" },
      { status: 500 }
    );
  }
}
