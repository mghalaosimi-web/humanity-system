import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireApiAccess(request, "cases", "update");
    if (actor instanceof NextResponse) return actor;

    const resolvedParams = await params;
    const caseId = Number.parseInt(resolvedParams.id, 10);

    if (!caseId) {
      return NextResponse.json({ error: "معرف الحالة غير صالح" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      select: { id: true, status: true, patient: { select: { fullName: true } } },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "الحالة غير موجودة" }, { status: 404 });
    }

    if (patientCase.status === "مغلق") {
      return NextResponse.json({ error: "الملف مغلق بالفعل" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      // Update case status
      await tx.patientCase.update({
        where: { id: caseId },
        data: { status: "مغلق" },
      });

      // Create timeline entry
      await tx.timeline.create({
        data: {
          caseId,
          action: "إغلاق ملف",
          description: "تم إغلاق الحالة بواسطة المستخدم",
          createdById: actor.id,
        },
      });
    });

    // Create audit log
    await createAuditLog({
      action: "CLOSE_CASE",
      module: "cases",
      entityType: "patientCase",
      entityId: caseId,
      entityName: `ملف المريض ${patientCase.patient?.fullName || ""}`,
      actor: actor,
      details: "تم إغلاق الملف العلاجي",
      oldValues: { status: patientCase.status },
      newValues: { status: "مغلق" },
      ipAddress: request.headers.get("x-forwarded-for") || undefined,
      userAgent: request.headers.get("user-agent") || undefined,
    });

    return NextResponse.json({ success: true, message: "تم إغلاق الملف بنجاح" }, { status: 200 });
  } catch (error) {
    const isPrismaError =
      (error && typeof error === "object" && "code" in error && error.code === "P1001") ||
      (error instanceof Error && error.message.includes("P1001")) ||
      (error instanceof Error && error.message.includes("Can't reach database server")) ||
      (error instanceof Error && error.message.includes("ECONNREFUSED"));

    if (isPrismaError) {
      return NextResponse.json(
        { success: false, error: "تعذر الاتصال بقاعدة البيانات." },
        { status: 503 },
      );
    }

    console.error("API Error in POST /close:", error);
    return NextResponse.json(
      { success: false, error: "حدث خطأ داخلي في الخادم." },
      { status: 500 },
    );
  }
}
