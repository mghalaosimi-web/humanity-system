import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  let actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const actor2 = await requireApiAccess(request, "finance", "read").catch(() => null);
    if (actor2 instanceof NextResponse) return actor2;
  }

  try {
    const caseId = parseInt(resolvedParams.id);
    const expenses = await prisma.patientCaseExpense.findMany({
      where: { caseId },
      orderBy: { createdAt: 'desc' },
      include: { spentBy: { select: { name: true } }, approval: true, service: true }
    });

    return NextResponse.json({ data: expenses });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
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
    const { approvalId, serviceId, category, description, amount, quantity, source, paidTo, notes } = body;

    const unitPrice = parseFloat(amount.toString());
    const qty = quantity ? parseFloat(quantity.toString()) : 1;
    const total = unitPrice * qty;

    const expense = await prisma.patientCaseExpense.create({
      data: {
        caseId,
        approvalId: approvalId ? parseInt(approvalId.toString()) : null,
        serviceId: serviceId ? parseInt(serviceId.toString()) : null,
        category,
        description,
        amount: unitPrice,
        quantity: qty,
        total,
        source: source || "internal",
        paidTo,
        notes,
        spentById: actor.id
      }
    });

    // Update case spent amount
    await prisma.patientCase.update({
      where: { id: caseId },
      data: { spentAmount: { increment: total } }
    });

    await prisma.timeline.create({
      data: {
        caseId,
        action: "تم تسجيل مصروف جديد",
        description: `بمبلغ ${total} ريال - ${category} ${description ? `(${description})` : ''}`,
        createdById: actor.id,
      }
    });

    return NextResponse.json({ data: expense, message: "تم تسجيل المصروف بنجاح" }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to add expense" }, { status: 500 });
  }
}
