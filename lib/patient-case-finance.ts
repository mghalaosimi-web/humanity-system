import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

const OPEN_APPROVAL_TYPES = new Set(["اعتماد مفتوح", "مفتوح"]);

const CATEGORY_ACCOUNT_MAP: Record<
  string,
  { accountCode: string; accountName: string; costCenterCode: string; costCenterName: string }
> = {
  patient: {
    accountCode: "PAT-001",
    accountName: "حساب المرضى",
    costCenterCode: "CC-PATIENTS",
    costCenterName: "مركز تكلفة المرضى",
  },
  lab: {
    accountCode: "PAT-LAB",
    accountName: "حساب فحوصات",
    costCenterCode: "CC-LAB",
    costCenterName: "مركز تكلفة الفحوصات",
  },
  radiology: {
    accountCode: "PAT-RAD",
    accountName: "حساب أشعة",
    costCenterCode: "CC-RAD",
    costCenterName: "مركز تكلفة الأشعة",
  },
  medication: {
    accountCode: "PAT-MED",
    accountName: "حساب أدوية",
    costCenterCode: "CC-MED",
    costCenterName: "مركز تكلفة الأدوية",
  },
  medical: {
    accountCode: "PAT-MEDICAL",
    accountName: "حساب المرضى",
    costCenterCode: "CC-PATIENTS",
    costCenterName: "مركز تكلفة المرضى",
  },
  surgery: {
    accountCode: "PAT-SUR",
    accountName: "حساب عمليات",
    costCenterCode: "CC-SUR",
    costCenterName: "مركز تكلفة العمليات",
  },
  emergency: {
    accountCode: "PAT-ER",
    accountName: "حساب المرضى",
    costCenterCode: "CC-ER",
    costCenterName: "مركز تكلفة الطوارئ",
  },
  administrative: {
    accountCode: "PAT-ADM",
    accountName: "حساب إداري",
    costCenterCode: "CC-ADM",
    costCenterName: "مركز تكلفة إداري",
  },
  companion: {
    accountCode: "PAT-COM",
    accountName: "حساب مرافق",
    costCenterCode: "CC-COM",
    costCenterName: "مركز تكلفة المرافق",
  },
  financial: {
    accountCode: "PAT-FIN",
    accountName: "حساب المرضى",
    costCenterCode: "CC-FIN",
    costCenterName: "مركز تكلفة مالية",
  },
  transport: {
    accountCode: "PAT-TRN",
    accountName: "حساب نقل",
    costCenterCode: "CC-TRN",
    costCenterName: "مركز تكلفة النقل",
  },
};

export type PatientCaseFinancialSummary = {
  totalApproved: number;
  totalSpent: number;
  remaining: number;
  surplus: number;
  financialStatus: string;
  hasOpenApproval: boolean;
};

export function normalizePatientExpenseCategory(category: string | null | undefined) {
  const value = (category || "").trim().toLowerCase();

  if (!value) return "patient";
  if (["lab", "laboratory", "فحوصات", "مختبر"].includes(value)) return "lab";
  if (["radiology", "xray", "x-ray", "أشعة", "اشعة"].includes(value)) return "radiology";
  if (["medication", "medicine", "pharmacy", "أدوية", "ادوية"].includes(value)) return "medication";
  if (["medical", "treatment", "علاج", "خدمات طبية"].includes(value)) return "medical";
  if (["surgery", "operation", "عمليات", "جراحة"].includes(value)) return "surgery";
  if (["emergency", "طوارئ"].includes(value)) return "emergency";
  if (["administrative", "admin", "إداري", "اداري"].includes(value)) return "administrative";
  if (["companion", "مرافق"].includes(value)) return "companion";
  if (["financial", "finance", "مالية", "مالي"].includes(value)) return "financial";
  if (["transport", "نقل"].includes(value)) return "transport";
  return "patient";
}

export async function getPatientCaseFinancialSummary(
  db: DbClient,
  caseId: number,
): Promise<PatientCaseFinancialSummary> {
  const [approvals, expenses] = await Promise.all([
    db.patientCaseApproval.findMany({
      where: { caseId, status: { not: "ملغي" } },
      select: { amount: true, type: true, hasLimit: true },
    }),
    db.patientCaseExpense.findMany({
      where: { caseId },
      select: { total: true },
    }),
  ]);

  const totalApproved = approvals.reduce((sum, approval) => sum + Number(approval.amount || 0), 0);
  const totalSpent = expenses.reduce((sum, expense) => sum + Number(expense.total || 0), 0);
  const hasOpenApproval = approvals.some(
    (approval) => !approval.hasLimit || OPEN_APPROVAL_TYPES.has((approval.type || "").trim()),
  );
  const remaining = hasOpenApproval ? 0 : Math.max(totalApproved - totalSpent, 0);
  const surplus = hasOpenApproval ? 0 : Math.max(totalApproved - totalSpent, 0);

  let financialStatus = "لا يوجد اعتماد";
  if (hasOpenApproval) {
    financialStatus = "مفتوح";
  } else if (totalApproved <= 0 && totalSpent <= 0) {
    financialStatus = "جديدة";
  } else if (totalApproved > 0 && totalSpent === 0) {
    financialStatus = "معتمد";
  } else if (totalApproved > 0 && totalSpent < totalApproved) {
    financialStatus = "قيد الصرف";
  } else if (totalApproved > 0 && totalSpent === totalApproved) {
    financialStatus = "مكتمل";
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
  const normalized = normalizePatientExpenseCategory(input.category);
  const config = CATEGORY_ACCOUNT_MAP[normalized] || CATEGORY_ACCOUNT_MAP.patient;

  const account = await db.account.upsert({
    where: { code: config.accountCode },
    update: {
      name: config.accountName,
      isActive: true,
    },
    create: {
      code: config.accountCode,
      name: config.accountName,
      type: "expense",
      isLeaf: true,
      level: 1,
      isActive: true,
    },
  });

  const costCenter = await db.costCenter.upsert({
    where: { code: config.costCenterCode },
    update: {
      name: config.costCenterName,
      isActive: true,
    },
    create: {
      code: config.costCenterCode,
      name: config.costCenterName,
      description: "ربط محاسبي تلقائي لمصروفات الحالات الطبية",
      isActive: true,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "expense",
      amount: input.amount,
      notes: input.notes || `مصروف حالة طبية #${input.caseId}`,
      accountId: account.id,
      costCenterId: costCenter.id,
      entityType: "patient_case_expense",
      entityId: input.expenseId,
      createdById: input.actorId ?? null,
    },
  });

  return { account, costCenter };
}
