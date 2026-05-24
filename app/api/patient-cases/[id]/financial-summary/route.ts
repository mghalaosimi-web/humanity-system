import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { getPatientCaseFinancialSummary } from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

async function requireCasesOrFinanceRead(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  return requireApiAccess(request, "finance", "read");
}

function normalizeExpenseCategory(category: string) {
  const value = category.trim().toLowerCase();
  if (value.includes("lab")) return "Lab";
  if (value.includes("radio")) return "Radiology";
  if (value.includes("medic")) return "Medication";
  if (value.includes("surg")) return "Surgery";
  if (value.includes("emer")) return "Emergency";
  if (value.includes("admin")) return "Administrative";
  if (value.includes("compan")) return "Companion";
  if (value.includes("trans")) return "Transport";
  return "Other";
}

function mapExpenseSource(source?: string | null, category?: string | null) {
  const sourceValue = String(source || "").trim().toLowerCase();
  const categoryValue = String(category || "").trim().toLowerCase();

  if (sourceValue === "pharmacy" || categoryValue.includes("medic")) return "دواء";
  if (categoryValue.includes("lab")) return "فحص";
  if (categoryValue.includes("radio")) return "أشعة";
  if (categoryValue.includes("surg")) return "عملية";
  if (categoryValue.includes("compan")) return "مرافق";
  if (sourceValue === "internal") return "خدمة";
  return "مصروف";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const actor = await requireCasesOrFinanceRead(request);
  if (actor instanceof NextResponse) return actor;
  const resolvedParams = await params;
  const caseId = Number.parseInt(resolvedParams.id, 10);
  try {
    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      select: {
        id: true,
        patientId: true,
        status: true,
        caseType: true,
        patient: {
          select: {
            id: true,
            fullName: true,
          },
        },
        approvals: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            approvalNumber: true,
            type: true,
            amount: true,
            hasLimit: true,
            dayLimit: true,
            includedServices: true,
            status: true,
            notes: true,
            createdAt: true,
            approvedBy: {
              select: {
                name: true,
              },
            },
          },
        },
        expenses: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            category: true,
            description: true,
            amount: true,
            quantity: true,
            total: true,
            source: true,
            paidTo: true,
            notes: true,
            createdAt: true,
            service: {
              select: {
                id: true,
                name: true,
              },
            },
            spentBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!patientCase) {
      return jsonUtf8({ error: "Case not found" }, { status: 404 });
    }

    const summary = await getPatientCaseFinancialSummary(prisma, caseId);
    const expenseIds = patientCase.expenses.map((expense) => expense.id);
    const transactions =
      expenseIds.length === 0
        ? []
        : await prisma.financialTransaction.findMany({
            where: {
              entityType: "patient_case_expense",
              entityId: { in: expenseIds },
            },
            select: {
              id: true,
              amount: true,
              date: true,
              notes: true,
              entityId: true,
              account: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                },
              },
              costCenter: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 30,
          });

    const transactionMap = new Map(transactions.map((item) => [item.entityId ?? 0, item]));
    const distributionMap = new Map<string, number>();

    const expenses = patientCase.expenses.map((expense) => {
      const linkedTransaction = transactionMap.get(expense.id);
      const bucket = normalizeExpenseCategory(expense.category || "Other");
      distributionMap.set(bucket, (distributionMap.get(bucket) || 0) + Number(expense.total || 0));

      return {
        ...expense,
        sourceLabel: mapExpenseSource(expense.source, expense.category),
        account: linkedTransaction?.account ?? null,
        costCenter: linkedTransaction?.costCenter ?? null,
        transactionId: linkedTransaction?.id ?? null,
        transactionDate: linkedTransaction?.date ?? null,
      };
    });

    const distribution = Array.from(distributionMap.entries()).map(([category, total]) => ({
      category,
      total,
    }));

    return jsonUtf8({
      data: {
        caseId: patientCase.id,
        patientId: patientCase.patientId,
        patientName: patientCase.patient.fullName,
        caseStatus: patientCase.status,
        caseType: patientCase.caseType,
        summary: {
          ...summary,
          overrun: summary.surplus,
          spendPercentage: Math.max(0, Math.min(100, Math.round(summary.spendRatio * 100))),
        },
        approvals: patientCase.approvals,
        expenses,
        distribution,
        recentTransactions: transactions.map((transaction) => ({
          ...transaction,
          caseId: patientCase.id,
          patientId: patientCase.patientId,
          patientName: patientCase.patient.fullName,
        })),
      },
    });
  } catch (error) {
    console.error("Error fetching financial summary:", error);
    return jsonUtf8(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch financial summary",
      },
      { status: 500 },
    );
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
