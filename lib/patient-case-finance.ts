import type { Prisma, PrismaClient } from "@prisma/client";
import {
  assertPatientCaseCanSpend,
  createFinancialTransactionForCaseExpense,
  normalizePatientExpenseCategory,
} from "@/lib/finance-accounting";

type DbClient = PrismaClient | Prisma.TransactionClient;

const OPEN_APPROVAL_TYPES = new Set(["اعتماد مفتوح", "مفتوح"]);

export type PatientCaseFinancialSummary = {
  totalApproved: number;
  totalSpent: number;
  remaining: number;
  surplus: number;
  financialStatus: string;
  hasOpenApproval: boolean;
  spendRatio: number;
};

export { assertPatientCaseCanSpend, normalizePatientExpenseCategory };

export async function getPatientCaseFinancialSummary(
  db: DbClient,
  caseId: number,
): Promise<PatientCaseFinancialSummary> {
  const [approvals, expensesAggregate] = await Promise.all([
    db.patientCaseApproval.findMany({
      where: { caseId, status: { not: "ملغي" } },
      select: { amount: true, type: true, hasLimit: true },
    }),
    db.patientCaseExpense.aggregate({
      where: { caseId },
      _sum: { total: true },
    }),
  ]);

  const totalApproved = approvals.reduce((sum, approval) => sum + Number(approval.amount || 0), 0);
  const totalSpent = Number(expensesAggregate._sum.total || 0);
  const hasOpenApproval = approvals.some(
    (approval) => !approval.hasLimit || OPEN_APPROVAL_TYPES.has((approval.type || "").trim()),
  );
  const rawRemaining = totalApproved - totalSpent;
  const remaining = Math.max(rawRemaining, 0);
  const surplus = Math.max(totalSpent - totalApproved, 0);
  const spendRatio = totalApproved > 0 ? totalSpent / totalApproved : 0;

  let financialStatus = "لا يوجد اعتماد";
  if (hasOpenApproval) {
    financialStatus = "اعتماد مفتوح";
  } else if (totalApproved <= 0 && totalSpent <= 0) {
    financialStatus = "لم يبدأ";
  } else if (totalApproved > 0 && totalSpent === 0) {
    financialStatus = "نشط";
  } else if (totalApproved > 0 && totalSpent < totalApproved && spendRatio >= 0.85) {
    financialStatus = "قريب من الانتهاء";
  } else if (totalApproved > 0 && totalSpent < totalApproved) {
    financialStatus = "نشط";
  } else if (totalApproved > 0 && totalSpent === totalApproved) {
    financialStatus = "منتهي";
  } else if (totalApproved > 0 && totalSpent > totalApproved) {
    financialStatus = "تجاوز السقف";
  }

  return {
    totalApproved,
    totalSpent,
    remaining,
    surplus,
    financialStatus,
    hasOpenApproval,
    spendRatio,
  };
}

export async function syncPatientCaseFinancials(db: DbClient, caseId: number) {
  const summary = await getPatientCaseFinancialSummary(db, caseId);

  await db.patientCase.update({
    where: { id: caseId },
    data: {
      approvedAmount: summary.totalApproved,
      spentAmount: summary.totalSpent,
      remainingAmount: summary.remaining,
    },
  });

  return summary;
}

export async function ensurePatientExpenseFinancialLink(
  db: DbClient,
  input: {
    caseId: number;
    expenseId: number;
    category: string;
    amount: number;
    actorId?: number | null;
    notes?: string | null;
  },
) {
  return createFinancialTransactionForCaseExpense(db, input);
}
