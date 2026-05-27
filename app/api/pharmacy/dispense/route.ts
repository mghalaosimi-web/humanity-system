import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAccess } from "@/lib/guards";
import { handleApiError, ApiError } from "@/lib/api-response";
import {
  assertPatientCaseCanSpend,
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";

export const runtime = "nodejs";

const DispenseRequestSchema = z.object({
  caseId: z.number().int().positive("معرف الحالة يجب أن يكون رقماً صحيحاً موجباً."),
  items: z
    .array(
      z.object({
        medicineName: z.string().min(1, "اسم الدواء مطلوب."),
        quantity: z.number().positive("الكمية يجب أن تكون أكبر من صفر."),
        price: z.number().nonnegative("السعر يجب أن يكون أكبر من أو يساوي صفر."),
      })
    )
    .min(1, "يجب تحديد دواء واحد على الأقل."),
  deliveredTo: z.string().min(1, "اسم المستلم مطلوب."),
  handedBy: z.string().min(1, "اسم المسلم (الموظف) مطلوب."),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    // 1. RBAC Guard: Ensure user has pharmacy create access
    const actor = await requireApiAccess(request, "pharmacy", "create");
    if (actor instanceof NextResponse) {
      return actor;
    }

    // 2. Parse and Validate Request Body
    const body = await request.json();
    const validationResult = DispenseRequestSchema.safeParse(body);
    if (!validationResult.success) {
      const errorMsg = validationResult.error.issues.map((e) => e.message).join(" | ");
      throw new ApiError(errorMsg, 400);
    }

    const { caseId, items, deliveredTo, handedBy, notes: customNotes } = validationResult.data;

    // 3. ACID Transaction for Dispensing Process
    const result = await prisma.$transaction(async (tx) => {
      // 3.1. Retrieve and verify Patient Case
      const patientCase = await tx.patientCase.findUnique({
        where: { id: caseId },
        include: {
          patient: {
            select: { fullName: true },
          },
        },
      });

      if (!patientCase) {
        throw new ApiError("الحالة العلاجية المحددة غير موجودة في النظام.", 404);
      }

      // 3.2. Calculate totals and check budget limit
      const totalCost = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
      const roundedTotal = Math.round((totalCost + Number.EPSILON) * 100) / 100;

      // Will throw an error internally if case cannot spend this amount
      await assertPatientCaseCanSpend(tx, {
        caseId,
        additionalAmount: roundedTotal,
      });

      // 3.3. Create PatientCaseExpense (category: "Medication", source: "pharmacy")
      const medicinesList = items
        .map((i) => `${i.medicineName} (${i.quantity} × ${i.price} ر.ي)`)
        .join("، ");
      const expenseDescription = `صرف أدوية: ${medicinesList}`;
      const expenseNotes = `المستلم: ${deliveredTo} | المسلم: ${handedBy}${
        customNotes ? ` | ملاحظات: ${customNotes}` : ""
      }`;

      const expense = await tx.patientCaseExpense.create({
        data: {
          caseId,
          category: "Medication",
          description: expenseDescription,
          amount: roundedTotal, // Representing total cost block
          quantity: 1,
          total: roundedTotal,
          source: "pharmacy",
          paidTo: "Pharmacy",
          notes: expenseNotes,
          spentById: actor.id,
        },
      });

      // 3.4. Create double-entry FinancialTransaction:
      // Debit: Patient Expense Account (EXP-PAT-MED)
      // Credit: Cash Account (AST-CASH-GEN)
      await ensurePatientExpenseFinancialLink(tx, {
        caseId,
        expenseId: expense.id,
        category: "Medication",
        amount: roundedTotal,
        actorId: actor.id,
        notes: `صرف أدوية للحالة #${caseId} للمريض ${patientCase.patient.fullName}`,
      });

      // 3.5. Create Timeline entry for patient case
      await tx.timeline.create({
        data: {
          caseId,
          action: "صرف أدوية",
          description: `تم صرف علاجات بتكلفة ${roundedTotal.toLocaleString()} ر.ي للمستلم: ${deliveredTo}. الأدوية: ${medicinesList}`,
          createdById: actor.id,
        },
      });

      return {
        expenseId: expense.id,
        totalCost: roundedTotal,
        patientName: patientCase.patient.fullName,
      };
    });

    // 4. Sync patient financial totals outside transaction block to prevent long locks (per codebase patterns)
    await syncPatientCaseFinancials(prisma, caseId);

    // 5. Return success details
    return NextResponse.json(
      {
        success: true,
        message: "تم صرف الأدوية واعتماد القيد المالي المزدوج بنجاح.",
        data: {
          expenseId: result.expenseId,
          totalCost: result.totalCost,
          patientName: result.patientName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "حدث خطأ غير متوقع أثناء صرف الأدوية.");
  }
}
