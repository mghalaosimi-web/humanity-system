import { NextRequest, NextResponse } from "next/server";
import {
  assertPatientCaseCanSpend,
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

async function requireCasesOrFinanceRead(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  const financeActor = await requireApiAccess(request, "finance", "read");
  return financeActor;
}

async function requireCasesOrFinanceCreate(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "create").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  const casesActor = await requireApiAccess(request, "cases", "create");
  return casesActor;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await requireCasesOrFinanceRead(request);
  if (actor instanceof NextResponse) return actor;

  const resolvedParams = await params;

  try {
    const caseId = Number.parseInt(resolvedParams.id, 10);
    const expenses = await prisma.patientCaseExpense.findMany({
      where: { caseId },
      orderBy: { createdAt: "desc" },
      include: {
        spentBy: { select: { id: true, name: true } },
        approval: true,
        service: true,
      },
    });

    return NextResponse.json({ data: expenses });
  } catch (error: any) {
    console.error("Error fetching expenses:", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await requireCasesOrFinanceCreate(request);
  if (actor instanceof NextResponse) return actor;

  const resolvedParams = await params;

  try {
    const caseId = Number.parseInt(resolvedParams.id, 10);
    const body = (await request.json()) as Record<string, unknown>;
    const amount = Number(body.amount ?? 0);
    const quantity = Number(body.quantity ?? 1);
    const total = amount * quantity;
    const category = String(body.category ?? "").trim();
    const description = String(body.description ?? "").trim() || null;
    const source = String(body.source ?? "internal").trim() || "internal";
    const paidTo = String(body.paidTo ?? "").trim() || null;
    const notes = String(body.notes ?? "").trim() || null;
    const approvalId = body.approvalId ? Number(body.approvalId) : null;
    const serviceId = body.serviceId ? Number(body.serviceId) : null;

    if (!caseId || !category || amount < 0 || quantity <= 0) {
      return NextResponse.json({ error: "Invalid expense payload" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: { patient: { select: { fullName: true } } },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    await assertPatientCaseCanSpend(prisma, {
      caseId,
      additionalAmount: total,
    });

    const expense = await prisma.patientCaseExpense.create({
      data: {
        caseId,
        approvalId,
        serviceId,
        category,
        description,
        amount,
        quantity,
        total,
        source,
        paidTo,
        notes,
        spentById: actor.id,
      },
    });

    await ensurePatientExpenseFinancialLink(prisma, {
      caseId,
      expenseId: expense.id,
      category,
      amount: total,
      actorId: actor.id,
      notes: description || notes || `مصروف حالة للمريض ${patientCase.patient.fullName}`,
    });

    await prisma.timeline.create({
      data: {
        caseId,
        action: "تسجيل مصروف",
        description: `تم تسجيل مصروف ${category} بقيمة ${total}${description ? ` - ${description}` : ""}.`,
        createdById: actor.id,
      },
    });

    await syncPatientCaseFinancials(prisma, caseId);

    return NextResponse.json(
      { data: expense, message: "تم تسجيل المصروف بنجاح" },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error creating expense:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add expense" },
      { status: 500 },
    );
  }
}
