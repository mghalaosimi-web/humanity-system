import { NextRequest, NextResponse } from "next/server";
import { mapDbDeathExpense, mapDeathExpensePayload } from "@/lib/db-mappers";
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

  const expenses = await prisma.deathExpense.findMany({
    where: { caseId },
    orderBy: { expenseDate: "desc" },
  });

  return NextResponse.json(expenses.map(mapDbDeathExpense));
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

  const created = await prisma.deathExpense.create({
    data: mapDeathExpensePayload(body, caseId),
  });

  return NextResponse.json(mapDbDeathExpense(created), { status: 201 });
}
