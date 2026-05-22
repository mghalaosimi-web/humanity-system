import type { Prisma, PrismaClient } from "@prisma/client";
import { createAuditLog } from "@/lib/audit-server";

type DbClient = PrismaClient | Prisma.TransactionClient;

export type PatientExpenseCategoryKey =
  | "lab"
  | "radiology"
  | "medication"
  | "medical"
  | "surgery"
  | "emergency"
  | "administrative"
  | "companion"
  | "transport"
  | "other";

type AccountConfig = {
  root: {
    code: string;
    name: string;
  };
  leaf: {
    code: string;
    name: string;
  };
};

type CostCenterConfig = {
  code: string;
  name: string;
  description: string;
};

const OPEN_APPROVAL_TYPES = new Set(["اعتماد مفتوح", "مفتوح"]);

const PATIENT_EXPENSE_ACCOUNT_ROOT: AccountConfig["root"] = {
  code: "EXP-PATIENTS",
  name: "مصروفات المرضى",
};

const PHARMACY_GENERAL_ACCOUNT_ROOT: AccountConfig["root"] = {
  code: "EXP-PHARMACY",
  name: "مصروفات الصيدلية",
};

const PATIENT_ACCOUNT_MAP: Record<PatientExpenseCategoryKey, AccountConfig> = {
  lab: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-LAB", name: "حساب فحوصات المرضى" },
  },
  radiology: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-RAD", name: "حساب أشعة المرضى" },
  },
  medication: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-MED", name: "حساب أدوية المرضى" },
  },
  medical: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-MEDICAL", name: "حساب خدمات طبية" },
  },
  surgery: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-SUR", name: "حساب عمليات" },
  },
  emergency: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-ER", name: "حساب طوارئ" },
  },
  administrative: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-ADM", name: "حساب إداري" },
  },
  companion: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-COM", name: "حساب مرافق" },
  },
  transport: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-TRN", name: "حساب نقل" },
  },
  other: {
    root: PATIENT_EXPENSE_ACCOUNT_ROOT,
    leaf: { code: "EXP-PAT-OTH", name: "حساب مصروفات مرضى أخرى" },
  },
};

const PHARMACY_GENERAL_ACCOUNT: AccountConfig = {
  root: PHARMACY_GENERAL_ACCOUNT_ROOT,
  leaf: { code: "EXP-PHARMACY-DIRECT", name: "حساب صرف صيدلية مباشر" },
};

const COST_CENTER_MAP: Record<string, CostCenterConfig> = {
  patients: {
    code: "CC-PATIENTS",
    name: "مركز تكلفة المرضى",
    description: "مركز تكلفة عام لملفات المرضى والمصروفات المساندة.",
  },
  pharmacy: {
    code: "CC-PHARMACY",
    name: "مركز تكلفة الصيدلية",
    description: "مركز تكلفة صرف الأدوية والحركات العامة للصيدلية.",
  },
  medical: {
    code: "CC-MEDICAL",
    name: "مركز تكلفة الخدمات الطبية",
    description: "مركز تكلفة الخدمات الطبية اليومية للمريض.",
  },
  surgery: {
    code: "CC-SURGERY",
    name: "مركز تكلفة العمليات",
    description: "مركز تكلفة العمليات والإجراءات الجراحية.",
  },
  diagnostics: {
    code: "CC-DIAGNOSTICS",
    name: "مركز تكلفة الفحوصات والأشعة",
    description: "مركز تكلفة الفحوصات المخبرية والأشعة.",
  },
};

export function normalizePatientExpenseCategory(category: string | null | undefined): PatientExpenseCategoryKey {
  const value = (category || "").trim().toLowerCase();

  if (!value) return "other";
  if (["lab", "laboratory", "فحوصات", "مختبر", "cbc"].includes(value)) return "lab";
  if (["radiology", "xray", "x-ray", "أشعة", "اشعة"].includes(value)) return "radiology";
  if (["medication", "medicine", "pharmacy", "أدوية", "ادوية"].includes(value)) return "medication";
  if (["medical", "treatment", "علاج", "خدمات طبية", "consultation"].includes(value)) return "medical";
  if (["surgery", "operation", "operations", "عمليات", "جراحة"].includes(value)) return "surgery";
  if (["emergency", "طوارئ"].includes(value)) return "emergency";
  if (["administrative", "admin", "إداري", "اداري"].includes(value)) return "administrative";
  if (["companion", "مرافق"].includes(value)) return "companion";
  if (["transport", "نقل"].includes(value)) return "transport";
  if (["other", "أخرى", "اخرى"].includes(value)) return "other";
  return "other";
}

export function mapServiceCategoryToAccount(category: string | null | undefined) {
  const normalized = normalizePatientExpenseCategory(category);
  return PATIENT_ACCOUNT_MAP[normalized];
}

export function mapServiceCategoryToCostCenter(category: string | null | undefined) {
  const normalized = normalizePatientExpenseCategory(category);

  if (normalized === "lab" || normalized === "radiology") {
    return COST_CENTER_MAP.diagnostics;
  }

  if (normalized === "medication") {
    return COST_CENTER_MAP.pharmacy;
  }

  if (normalized === "surgery") {
    return COST_CENTER_MAP.surgery;
  }

  if (normalized === "medical" || normalized === "emergency") {
    return COST_CENTER_MAP.medical;
  }

  return COST_CENTER_MAP.patients;
}

async function ensureAccountTree(db: DbClient, config: AccountConfig) {
  let type = "expense";
  if (config.root.code.startsWith("REV")) {
    type = "revenue";
  } else if (config.root.code.startsWith("AST")) {
    type = "asset";
  } else if (config.root.code.startsWith("LIA")) {
    type = "liability";
  } else if (config.root.code.startsWith("EQT")) {
    type = "equity";
  }

  const root = await db.account.upsert({
    where: { code: config.root.code },
    update: {
      name: config.root.name,
      type,
      isActive: true,
      isLeaf: false,
      level: 1,
    },
    create: {
      code: config.root.code,
      name: config.root.name,
      type,
      isActive: true,
      isLeaf: false,
      level: 1,
    },
  });

  const leaf = await db.account.upsert({
    where: { code: config.leaf.code },
    update: {
      name: config.leaf.name,
      type,
      isActive: true,
      isLeaf: true,
      level: 2,
      parentId: root.id,
    },
    create: {
      code: config.leaf.code,
      name: config.leaf.name,
      type,
      isActive: true,
      isLeaf: true,
      level: 2,
      parentId: root.id,
    },
  });

  return { root, leaf };
}

const CASH_ACCOUNT_GEN: AccountConfig = {
  root: { code: "AST-ASSETS", name: "الأصول" },
  leaf: { code: "AST-CASH-GEN", name: "حساب الصندوق العام (النقدية)" },
};

async function ensureCashAccount(db: DbClient) {
  const { leaf } = await ensureAccountTree(db, CASH_ACCOUNT_GEN);
  return leaf;
}

export async function ensurePatientExpenseAccount(db: DbClient, category: string | null | undefined) {
  const config = mapServiceCategoryToAccount(category);
  const { leaf } = await ensureAccountTree(db, config);
  return leaf;
}

export async function ensurePatientCostCenter(db: DbClient, category: string | null | undefined) {
  const config = mapServiceCategoryToCostCenter(category);

  return db.costCenter.upsert({
    where: { code: config.code },
    update: {
      name: config.name,
      description: config.description,
      isActive: true,
    },
    create: {
      code: config.code,
      name: config.name,
      description: config.description,
      isActive: true,
    },
  });
}

async function ensurePharmacyGeneralAccount(db: DbClient) {
  const { leaf } = await ensureAccountTree(db, PHARMACY_GENERAL_ACCOUNT);
  return leaf;
}

export async function createFinancialTransactionForCaseExpense(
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
  const existing = await db.financialTransaction.findFirst({
    where: {
      entityType: "patient_case_expense",
      entityId: input.expenseId,
    },
    select: {
      id: true,
      accountId: true,
      costCenterId: true,
    },
  });

  if (existing) {
    return existing;
  }

  const [account, costCenter] = await Promise.all([
    ensurePatientExpenseAccount(db, input.category),
    ensurePatientCostCenter(db, input.category),
  ]);

  const cashAccount = await ensureCashAccount(db);

  // Balanced double-entry posting inside single transaction execution context
  const debitTx = await db.financialTransaction.create({
    data: {
      transactionType: "expense", // Left side: Expense increase
      amount: roundCurrency(input.amount),
      notes: input.notes || `مصروف حالة علاجية #${input.caseId}`,
      accountId: account.id,
      costCenterId: costCenter.id,
      entityType: "patient_case_expense",
      entityId: input.expenseId,
      createdById: input.actorId ?? null,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "credit", // Right side: Cash (Asset) decrease
      amount: roundCurrency(input.amount),
      notes: `${input.notes || `مصروف حالة علاجية #${input.caseId}`} - مصدر النقدية`,
      accountId: cashAccount.id,
      costCenterId: costCenter.id,
      entityType: "patient_case_expense",
      entityId: input.expenseId,
      createdById: input.actorId ?? null,
    },
  });

  try {
    await createAuditLog({
      action: "CREATE",
      module: "finance",
      entityType: "patient_case_expense",
      entityId: input.expenseId,
      details: `تم تسجيل قيد مزدوج متوازن لمصروف الحالة العلاجية #${input.caseId} بمبلغ ${input.amount} (مدين: ${account.code}، دائن: ${cashAccount.code})`,
      actor: input.actorId ? { id: input.actorId } : null,
      newValues: { amount: input.amount, category: input.category },
    });
  } catch (auditErr) {
    console.error("Failed to log finance audit:", auditErr);
  }

  return db.financialTransaction.findUniqueOrThrow({
    where: { id: debitTx.id },
    include: {
      account: true,
      costCenter: true,
    },
  });
}

export async function createFinancialTransactionForDirectPharmacyDispense(
  db: DbClient,
  input: {
    dispenseId: number;
    amount: number;
    actorId?: number | null;
    notes?: string | null;
  },
) {
  const existing = await db.financialTransaction.findFirst({
    where: {
      entityType: "direct_pharmacy_dispense",
      entityId: input.dispenseId,
    },
    select: { id: true },
  });

  if (existing) {
    return existing;
  }

  const [account, costCenter] = await Promise.all([
    ensurePharmacyGeneralAccount(db),
    db.costCenter.upsert({
      where: { code: COST_CENTER_MAP.pharmacy.code },
      update: {
        name: COST_CENTER_MAP.pharmacy.name,
        description: COST_CENTER_MAP.pharmacy.description,
        isActive: true,
      },
      create: {
        code: COST_CENTER_MAP.pharmacy.code,
        name: COST_CENTER_MAP.pharmacy.name,
        description: COST_CENTER_MAP.pharmacy.description,
        isActive: true,
      },
    }),
  ]);

  const cashAccount = await ensureCashAccount(db);

  // Balanced double-entry posting inside single transaction execution context
  const debitTx = await db.financialTransaction.create({
    data: {
      transactionType: "expense", // Left side: Expense increase
      amount: roundCurrency(input.amount),
      notes: input.notes || "صرف مباشر من الصيدلية",
      accountId: account.id,
      costCenterId: costCenter.id,
      entityType: "direct_pharmacy_dispense",
      entityId: input.dispenseId,
      createdById: input.actorId ?? null,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "credit", // Right side: Cash (Asset) decrease
      amount: roundCurrency(input.amount),
      notes: `${input.notes || "صرف مباشر من الصيدلية"} - مصدر النقدية`,
      accountId: cashAccount.id,
      costCenterId: costCenter.id,
      entityType: "direct_pharmacy_dispense",
      entityId: input.dispenseId,
      createdById: input.actorId ?? null,
    },
  });

  try {
    await createAuditLog({
      action: "CREATE",
      module: "finance",
      entityType: "direct_pharmacy_dispense",
      entityId: input.dispenseId,
      details: `تم تسجيل قيد مزدوج متوازن لصرف الصيدلية المباشر بمبلغ ${input.amount} (مدين: ${account.code}، دائن: ${cashAccount.code})`,
      actor: input.actorId ? { id: input.actorId } : null,
      newValues: { amount: input.amount },
    });
  } catch (auditErr) {
    console.error("Failed to log finance audit:", auditErr);
  }

  return db.financialTransaction.findUniqueOrThrow({
    where: { id: debitTx.id },
    include: {
      account: true,
      costCenter: true,
    },
  });
}

export async function assertPatientCaseCanSpend(
  db: DbClient,
  input: {
    caseId: number;
    additionalAmount: number;
  },
) {
  const additionalAmount = Number(input.additionalAmount || 0);
  if (additionalAmount <= 0) {
    return {
      totalApproved: 0,
      totalSpent: 0,
      remaining: 0,
      hasOpenApproval: false,
      blocked: false,
    };
  }

  const [approvals, expensesAggregate] = await Promise.all([
    db.patientCaseApproval.findMany({
      where: {
        caseId: input.caseId,
        status: { not: "ملغي" },
      },
      select: {
        amount: true,
        hasLimit: true,
        type: true,
      },
    }),
    db.patientCaseExpense.aggregate({
      where: { caseId: input.caseId },
      _sum: { total: true },
    }),
  ]);

  const totalApproved = approvals.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalSpent = Number(expensesAggregate._sum.total || 0);
  const hasOpenApproval = approvals.some(
    (item) => !item.hasLimit || OPEN_APPROVAL_TYPES.has((item.type || "").trim()),
  );

  if (hasOpenApproval || totalApproved <= 0) {
    return {
      totalApproved,
      totalSpent,
      remaining: Math.max(totalApproved - totalSpent, 0),
      hasOpenApproval,
      blocked: false,
    };
  }

  const remaining = totalApproved - totalSpent;
  const nextSpent = totalSpent + additionalAmount;
  if (nextSpent > totalApproved) {
    throw new Error("لا يمكن تجاوز سقف الاعتماد الحالي لهذه الحالة.");
  }

  return {
    totalApproved,
    totalSpent,
    remaining,
    hasOpenApproval,
    blocked: false,
  };
}

function roundCurrency(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

const SUPPLY_ACCOUNT_ROOT: AccountConfig["root"] = {
  code: "EXP-SUPPLIES",
  name: "مصروفات المستلزمات والتموين",
};

const SUPPLY_ACCOUNT_MAP: Record<"med" | "food" | "ops" | "other", AccountConfig> = {
  med: {
    root: SUPPLY_ACCOUNT_ROOT,
    leaf: { code: "EXP-SUP-MED", name: "حساب مستلزمات طبية وأدوية" },
  },
  food: {
    root: SUPPLY_ACCOUNT_ROOT,
    leaf: { code: "EXP-SUP-FOOD", name: "حساب تغذية وإعاشة" },
  },
  ops: {
    root: SUPPLY_ACCOUNT_ROOT,
    leaf: { code: "EXP-SUP-OPS", name: "حساب مستلزمات عمليات" },
  },
  other: {
    root: SUPPLY_ACCOUNT_ROOT,
    leaf: { code: "EXP-SUP-OTH", name: "حساب مستلزمات أخرى" },
  },
};

const REVENUE_ACCOUNT_ROOT: AccountConfig["root"] = {
  code: "REV-DONATIONS",
  name: "إيرادات المساهمات والتبرعات",
};

const REVENUE_ACCOUNT_MAP: Record<string, AccountConfig> = {
  prisoner: {
    root: REVENUE_ACCOUNT_ROOT,
    leaf: { code: "REV-DON-PRIS", name: "حساب مساهمات النزلاء" },
  },
};

const EMPLOYEES_ACCOUNT_ROOT: AccountConfig["root"] = {
  code: "EXP-EMPLOYEES",
  name: "مصروفات الموظفين",
};

const EMPLOYEE_ALLOWANCE_ACCOUNT: AccountConfig = {
  root: EMPLOYEES_ACCOUNT_ROOT,
  leaf: { code: "EXP-EMP-ALLOWANCE", name: "حساب بدلات ومستحقات الموظفين" },
};

export function normalizeSupplyType(type: string | null | undefined): "med" | "food" | "ops" | "other" {
  const value = (type || "").trim().toLowerCase();
  if (!value) return "other";
  if (["أدوية", "طبية", "medical", "medicine", "medication", "مستلزمات طبية", "دواء", "med"].includes(value)) return "med";
  if (["غذاء", "تغذية", "food", "إعاشة", "سلة غذائية", "سلة", "سلال", "تموين"].includes(value)) return "food";
  if (["عمليات", "surgery", "ops", "عملية"].includes(value)) return "ops";
  return "other";
}

export async function createFinancialTransactionForSupply(
  db: DbClient,
  input: {
    supplyId: number;
    supplyType: string;
    amount: number;
    patientName: string;
    actorId?: number | null;
    notes?: string | null;
  },
) {
  const existing = await db.financialTransaction.findFirst({
    where: {
      entityType: "supply",
      entityId: input.supplyId,
    },
    select: { id: true },
  });

  if (existing) {
    return existing;
  }

  const normalized = normalizeSupplyType(input.supplyType);
  const config = SUPPLY_ACCOUNT_MAP[normalized];
  const { leaf } = await ensureAccountTree(db, config);

  const costCenter = await db.costCenter.upsert({
    where: { code: "CC-SUPPLIES" },
    update: {
      name: "مركز تكلفة التموين والمستلزمات",
      description: "مركز تكلفة لعمليات التموين والمستلزمات الطبية والغذائية.",
      isActive: true,
    },
    create: {
      code: "CC-SUPPLIES",
      name: "مركز تكلفة التموين والمستلزمات",
      description: "مركز تكلفة لعمليات التموين والمستلزمات الطبية والغذائية.",
      isActive: true,
    },
  });

  const cashAccount = await ensureCashAccount(db);

  // Balanced double-entry posting inside single transaction execution context
  const debitTx = await db.financialTransaction.create({
    data: {
      transactionType: "expense", // Left side: Expense increase
      amount: roundCurrency(input.amount),
      notes: input.notes || `مصروف مستلزمات (${input.supplyType}) للمريض ${input.patientName}`,
      accountId: leaf.id,
      costCenterId: costCenter.id,
      entityType: "supply",
      entityId: input.supplyId,
      createdById: input.actorId ?? null,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "credit", // Right side: Cash (Asset) decrease
      amount: roundCurrency(input.amount),
      notes: `${input.notes || `مصروف مستلزمات (${input.supplyType}) للمريض ${input.patientName}`} - مصدر النقدية`,
      accountId: cashAccount.id,
      costCenterId: costCenter.id,
      entityType: "supply",
      entityId: input.supplyId,
      createdById: input.actorId ?? null,
    },
  });

  try {
    await createAuditLog({
      action: "CREATE",
      module: "finance",
      entityType: "supply",
      entityId: input.supplyId,
      details: `تم تسجيل قيد مزدوج متوازن لمصروف تموين/مستلزمات بمبلغ ${input.amount} (مدين: ${leaf.code}، دائن: ${cashAccount.code}) للمريض ${input.patientName}`,
      actor: input.actorId ? { id: input.actorId } : null,
      newValues: { amount: input.amount, supplyType: input.supplyType, patientName: input.patientName },
    });
  } catch (auditErr) {
    console.error("Failed to log finance audit:", auditErr);
  }

  return db.financialTransaction.findUniqueOrThrow({
    where: { id: debitTx.id },
    include: {
      account: true,
      costCenter: true,
    },
  });
}

export async function createFinancialTransactionForSupporterContribution(
  db: DbClient,
  input: {
    contributionId: number;
    amount: number;
    prisonerName?: string;
    supporterName?: string;
    actorId?: number | null;
    notes?: string | null;
  },
) {
  const existing = await db.financialTransaction.findFirst({
    where: {
      entityType: "supporter_contribution",
      entityId: input.contributionId,
    },
    select: { id: true },
  });

  if (existing) {
    return existing;
  }

  const config = REVENUE_ACCOUNT_MAP.prisoner;
  const { leaf } = await ensureAccountTree(db, config);

  const costCenter = await db.costCenter.upsert({
    where: { code: "CC-PRISONERS" },
    update: {
      name: "مركز تكلفة النزلاء",
      description: "مركز تكلفة شؤون ومساهمات النزلاء.",
      isActive: true,
    },
    create: {
      code: "CC-PRISONERS",
      name: "مركز تكلفة النزلاء",
      description: "مركز تكلفة شؤون ومساهمات النزلاء.",
      isActive: true,
    },
  });

  const cashAccount = await ensureCashAccount(db);

  // Balanced double-entry posting inside single transaction execution context
  const debitTx = await db.financialTransaction.create({
    data: {
      transactionType: "debit", // Left side: Cash (Asset) increase
      amount: roundCurrency(input.amount),
      notes: input.notes || `مساهمة من الداعم (${input.supporterName || "فاعل خير"}) للنزيل ${input.prisonerName || "غير محدد"}`,
      accountId: cashAccount.id,
      costCenterId: costCenter.id,
      entityType: "supporter_contribution",
      entityId: input.contributionId,
      createdById: input.actorId ?? null,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "revenue", // Right side: Revenue increase
      amount: roundCurrency(input.amount),
      notes: `${input.notes || `مساهمة من الداعم (${input.supporterName || "فاعل خير"}) للنزيل ${input.prisonerName || "غير محدد"}`} - قيد الإيراد`,
      accountId: leaf.id,
      costCenterId: costCenter.id,
      entityType: "supporter_contribution",
      entityId: input.contributionId,
      createdById: input.actorId ?? null,
    },
  });

  try {
    await createAuditLog({
      action: "CREATE",
      module: "finance",
      entityType: "supporter_contribution",
      entityId: input.contributionId,
      details: `تم تسجيل قيد مزدوج متوازن لمساهمة الداعم بمبلغ ${input.amount} (مدين: ${cashAccount.code}، دائن: ${leaf.code}) للنزيل ${input.prisonerName || "غير محدد"}`,
      actor: input.actorId ? { id: input.actorId } : null,
      newValues: { amount: input.amount, supporterName: input.supporterName, prisonerName: input.prisonerName },
    });
  } catch (auditErr) {
    console.error("Failed to log finance audit:", auditErr);
  }

  return db.financialTransaction.findUniqueOrThrow({
    where: { id: debitTx.id },
    include: {
      account: true,
      costCenter: true,
    },
  });
}

export async function createFinancialTransactionForEmployeeAllowance(
  db: DbClient,
  input: {
    allowanceId: number;
    amount: number;
    employeeName: string;
    actorId?: number | null;
    notes?: string | null;
  },
) {
  const existing = await db.financialTransaction.findFirst({
    where: {
      entityType: "employee_allowance",
      entityId: input.allowanceId,
    },
    select: { id: true },
  });

  if (existing) {
    return existing;
  }

  const { leaf } = await ensureAccountTree(db, EMPLOYEE_ALLOWANCE_ACCOUNT);

  const costCenter = await db.costCenter.upsert({
    where: { code: "CC-EMPLOYEES" },
    update: {
      name: "مركز تكلفة الموظفين",
      description: "مركز تكلفة لجميع بدلات ورواتب ومصروفات الموظفين.",
      isActive: true,
    },
    create: {
      code: "CC-EMPLOYEES",
      name: "مركز تكلفة الموظفين",
      description: "مركز تكلفة لجميع بدلات ورواتب ومصروفات الموظفين.",
      isActive: true,
    },
  });

  const cashAccount = await ensureCashAccount(db);

  // Balanced double-entry posting inside single transaction execution context
  const debitTx = await db.financialTransaction.create({
    data: {
      transactionType: "expense", // Left side: Expense increase
      amount: roundCurrency(input.amount),
      notes: input.notes || `مصروف بدلات/مستحقات للموظف ${input.employeeName}`,
      accountId: leaf.id,
      costCenterId: costCenter.id,
      entityType: "employee_allowance",
      entityId: input.allowanceId,
      createdById: input.actorId ?? null,
    },
  });

  await db.financialTransaction.create({
    data: {
      transactionType: "credit", // Right side: Cash (Asset) decrease
      amount: roundCurrency(input.amount),
      notes: `${input.notes || `مصروف بدلات/مستحقات للموظف ${input.employeeName}`} - مصدر النقدية`,
      accountId: cashAccount.id,
      costCenterId: costCenter.id,
      entityType: "employee_allowance",
      entityId: input.allowanceId,
      createdById: input.actorId ?? null,
    },
  });

  try {
    await createAuditLog({
      action: "CREATE",
      module: "finance",
      entityType: "employee_allowance",
      entityId: input.allowanceId,
      details: `تم تسجيل قيد مزدوج متوازن لمصروف بدلات ومستحقات موظف بمبلغ ${input.amount} (مدين: ${leaf.code}، دائن: ${cashAccount.code}) للموظف ${input.employeeName}`,
      actor: input.actorId ? { id: input.actorId } : null,
      newValues: { amount: input.amount, employeeName: input.employeeName },
    });
  } catch (auditErr) {
    console.error("Failed to log finance audit:", auditErr);
  }

  return db.financialTransaction.findUniqueOrThrow({
    where: { id: debitTx.id },
    include: {
      account: true,
      costCenter: true,
    },
  });
}

export async function updateFinancialTransactionForEntity(
  db: DbClient,
  entityType: string,
  entityId: number,
  updates: {
    amount?: number;
    notes?: string;
  },
) {
  const txs = await db.financialTransaction.findMany({
    where: { entityType, entityId },
    select: { id: true, transactionType: true },
  });

  if (txs.length > 0) {
    const promises = txs.map((tx) => {
      let suffix = "";
      if (tx.transactionType === "credit" && updates.notes) {
        suffix = " - مصدر النقدية";
      } else if (tx.transactionType === "revenue" && updates.notes) {
        suffix = " - قيد الإيراد";
      }
      return db.financialTransaction.update({
        where: { id: tx.id },
        data: {
          amount: updates.amount !== undefined ? roundCurrency(updates.amount) : undefined,
          notes: updates.notes ? updates.notes + suffix : undefined,
        },
      });
    });

    const results = await Promise.all(promises);

    try {
      await createAuditLog({
        action: "UPDATE",
        module: "finance",
        entityType,
        entityId,
        details: `تم تحديث القيد المزدوج للكيان ${entityType} #${entityId} بمبلغ جديد ${updates.amount ?? "غير محدد"}`,
        newValues: updates,
      });
    } catch (auditErr) {
      console.error("Failed to log update finance audit:", auditErr);
    }

    return results[0];
  }
}

export async function deleteFinancialTransactionForEntity(
  db: DbClient,
  entityType: string,
  entityId: number,
) {
  const txs = await db.financialTransaction.findMany({
    where: { entityType, entityId },
    select: { id: true },
  });

  if (txs.length > 0) {
    await db.financialTransaction.deleteMany({
      where: {
        id: { in: txs.map((tx) => tx.id) },
      },
    });

    try {
      await createAuditLog({
        action: "DELETE",
        module: "finance",
        entityType,
        entityId,
        details: `تم حذف القيد المزدوج للكيان ${entityType} #${entityId}`,
      });
    } catch (auditErr) {
      console.error("Failed to log delete finance audit:", auditErr);
    }
  }
}
