import { NextRequest, NextResponse } from "next/server";
import { mapCaseExpensePayload, mapDbCaseExpense } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }

  const expenses = await prisma.caseExpense.findMany({
    where: { caseId },
    include: {
      spentBy: {
        select: { name: true },
      },
    },
    orderBy: { expenseDate: "desc" },
  });

  return NextResponse.json(expenses.map(mapDbCaseExpense));
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "cases", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const caseId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }

  const created = await prisma.caseExpense.create({
    data: mapCaseExpensePayload(
      {
        ...body,
        spentById: actor.id,
      },
      caseId,
    ),
    include: {
      spentBy: {
        select: { name: true },
      },
    },
  });

  return NextResponse.json(mapDbCaseExpense(created), { status: 201 });
}
