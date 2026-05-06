import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  
  if (actor instanceof NextResponse) {
    const actor2 = await requireApiAccess(request, "finance", "read").catch(() => null);
    if (actor2 instanceof NextResponse) return actor2;
  }

  try {
    const caseId = parseInt(resolvedParams.id);
    const approvals = await prisma.patientCaseApproval.findMany({
      where: { caseId },
      orderBy: { createdAt: 'desc' },
      include: { approvedBy: { select: { name: true } } }
    });

    return NextResponse.json({ data: approvals });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch approvals" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  // Let's allow cases create or finance create
  let actor = await requireApiAccess(request, "finance", "create").catch(() => null);
  if (actor instanceof NextResponse) {
     actor = await requireApiAccess(request, "cases", "create");
     if (actor instanceof NextResponse) return actor;
  }
  if (!actor || actor instanceof NextResponse) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const caseId = parseInt(resolvedParams.id);
    const body = await request.json();
    const { type, amount, hasLimit, dayLimit, includedServices, reason, notes } = body;

    const approvalNumber = `APP-${Date.now()}`;

    const approval = await prisma.patientCaseApproval.create({
      data: {
        caseId,
        approvalNumber,
        type,
        amount: amount ? parseFloat(amount.toString()) : 0,
        hasLimit: hasLimit ?? true,
        dayLimit: dayLimit ? parseInt(dayLimit.toString()) : null,
        includedServices,
        reason,
        notes,
        approvedById: actor.id,
        status: "نشط"
      }
    });

    // Update case total approved amount
    await prisma.patientCase.update({
      where: { id: caseId },
      data: { approvedAmount: { increment: approval.amount } }
    });

    await prisma.timeline.create({
      data: {
        caseId,
        action: "تمت إضافة اعتماد",
        description: `تم اعتماد مبلغ ${approval.amount} للحالة (${type})`,
        createdById: actor.id,
      }
    });

    await prisma.auditLog.create({
      data: {
        action: "إضافة",
        module: "الاعتمادات_مرضى",
        entityId: approval.id.toString(),
        entityName: approval.approvalNumber,
        actorId: actor.id,
        actorName: actor.name,
        details: `إضافة اعتماد بقيمة ${approval.amount} للحالة ${caseId}`
      }
    });

    return NextResponse.json({ data: approval, message: "تم إضافة الاعتماد بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to add approval" }, { status: 500 });
  }
}
