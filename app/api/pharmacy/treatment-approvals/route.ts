import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "finance", "read").catch(() => null);
  const pharmActor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
  if (actor instanceof NextResponse && pharmActor instanceof NextResponse) return actor;
  try {
    const approvals = await prisma.treatmentApproval.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { name: true } }
      }
    });
    return NextResponse.json({ data: approvals });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch treatment approvals" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "finance", "create");
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    const { name, type, amount, startDate, endDate, notes } = body;

    const approvalNumber = `EXT-${Date.now().toString().slice(-6)}`;

    const approval = await prisma.treatmentApproval.create({
      data: {
        approvalNumber,
        name,
        type: type || "EXTERNAL_TREATMENT",
        amount: parseFloat(amount),
        remainingAmount: parseFloat(amount),
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        notes,
        createdById: actor.id
      }
    });

    await prisma.auditLog.create({
      data: {
        action: "إضافة",
        module: "المالية",
        entityId: approval.id.toString(),
        entityName: approval.name,
        actorId: actor.id,
        actorName: actor.name,
        details: `إنشاء اعتماد علاج خارجي جديد بقيمة ${approval.amount}`
      }
    });

    await createRoleNotification("accountant", {
      title: "اعتماد مالي جديد للعلاج الخارجي",
      message: `تم إنشاء اعتماد جديد "${approval.name}" بقيمة ${approval.amount} ريال.`,
      type: "finance",
      module: "finance",
      priority: "high",
      relatedType: "treatment_approval",
      relatedId: approval.id.toString(),
      actionUrl: "/patients/pharmacy",
      createdById: actor.id
    });

    return NextResponse.json({ data: approval, message: "تم إنشاء الاعتماد بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل إنشاء الاعتماد" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
