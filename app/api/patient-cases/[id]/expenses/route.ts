import { NextRequest, NextResponse } from "next/server";
import {
  assertPatientCaseCanSpend,
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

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
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const actor = await requireCasesOrFinanceCreate(request);
  if (actor instanceof NextResponse) return actor;
  const resolvedParams = await params;
  try {
    const caseId = Number.parseInt(resolvedParams.id, 10);
    const body = (await request.json()) as Record<string, unknown>;

    const expenseParser = z.object({
      amount: z.number().positive("المبلغ يجب أن يكون قيمة موجبة"),
      quantity: z.number().positive("الكمية يجب أن تكون قيمة موجبة").default(1),
      category: z.string().min(1, "الفئة مطلوبة"),
    });

    const parsed = expenseParser.safeParse({
      amount: body.amount !== undefined ? Number(body.amount) : undefined,
      quantity: body.quantity !== undefined ? Number(body.quantity) : undefined,
      category: body.category,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: `بيانات غير صالحة: ${parsed.error.issues.map(e => e.message).join(", ")}` },
        { status: 400 }
      );
    }

    const { amount, quantity, category } = parsed.data;
    const total = amount * quantity;
    const description = String(body.description ?? "").trim() || null;
    const source = String(body.source ?? "internal").trim() || "internal";
    const paidTo = String(body.paidTo ?? "").trim() || null;
    const notes = String(body.notes ?? "").trim() || null;
    const approvalId = body.approvalId ? Number(body.approvalId) : null;
    const serviceId = body.serviceId ? Number(body.serviceId) : null;

    if (!caseId) {
      return NextResponse.json({ error: "رقم ID الخاص بالحالة غير صالح" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: { patient: { select: { fullName: true } } },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const expense = await prisma.$transaction(async (tx) => {
      await assertPatientCaseCanSpend(tx, {
        caseId,
        additionalAmount: total,
      });

      const newExpense = await tx.patientCaseExpense.create({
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

      await ensurePatientExpenseFinancialLink(tx, {
        caseId,
        expenseId: newExpense.id,
        category,
        amount: total,
        actorId: actor.id,
        notes: description || notes || `مصروف حالة للمريض ${patientCase.patient.fullName}`,
      });

      await tx.timeline.create({
        data: {
          caseId,
          action: "تسجيل مصروف",
          description: `تم تسجيل مصروف ${category} بقيمة ${total}${description ? ` - ${description}` : ""}.`,
          createdById: actor.id,
        },
      });

      await syncPatientCaseFinancials(tx, caseId);

      return newExpense;
    });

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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
