export const CASE_TYPES = [
  "مريض",
  "سجين",
  "حالة إنسانية",
  "حالة حرجة",
] as const;

export type CaseType = (typeof CASE_TYPES)[number];

export const APPROVAL_TYPES = [
  "اعتماد كامل",
  "اعتماد محدود بسقف",
  "اعتماد جزئي",
  "اعتماد يومي",
  "اعتماد مؤقت",
  "اعتماد مفتوح",
] as const;

export type ApprovalType = (typeof APPROVAL_TYPES)[number];

export const APPROVAL_COVERAGE_ITEMS = [
  "تسجيل",
  "فحوصات",
  "علاج",
  "أشعة",
  "إقامة",
  "عملية",
  "غير ذلك",
] as const;

export type ApprovalCoverageItem = (typeof APPROVAL_COVERAGE_ITEMS)[number];

export const HOSPITAL_OPTIONS = [
  "هيئة المستشفى الجمهوري بحجة",
  "تحويل إلى صنعاء",
  "مستشفى آخر",
] as const;

export const FINANCIAL_STATUSES = [
  "نشط",
  "قارب على الانتهاء",
  "منتهي",
  "مفتوح",
] as const;

export type FinancialStatus = (typeof FINANCIAL_STATUSES)[number];

export const BENEFICIARY_STATUSES = ["نشط", "متوقف", "متوفى"] as const;

export type BeneficiaryStatus = (typeof BENEFICIARY_STATUSES)[number];

export const CASE_EXPENSE_TYPES = [
  "تسجيل",
  "كشف",
  "فحص",
  "أشعة",
  "إقامة",
  "عملية",
  "تخدير",
  "مختبر",
  "عناية",
  "مصروف مريض",
  "مصروف مرافق",
  "مواصلات",
  "تغذية",
  "سكن",
  "غير ذلك",
] as const;

export type CaseExpenseType = (typeof CASE_EXPENSE_TYPES)[number];

export const DEATH_EXPENSE_TYPES = ["كفن", "نقل", "دفن", "مبلغ مساعدة للأهل"] as const;

export type DeathExpenseType = (typeof DEATH_EXPENSE_TYPES)[number];

export interface PrisonInfo {
  prisonName: string;
  prisonCity: string;
  authority: string;
}

export interface CaseApprovalRecord {
  id: number;
  approvalNumber: string;
  caseId: number;
  approvalType: ApprovalType;
  amount: number | null;
  daysCount: number | null;
  coveredItems: string[];
  hasFinancialCap: boolean;
  reason: string;
  notes: string;
  status: string;
  approvedById?: number | null;
  approvedByName?: string | null;
  approvedAt: string;
  createdAt: string;
}

export interface CaseExpenseRecord {
  id: number;
  caseId: number;
  expenseType: string;
  amount: number;
  expenseDate: string;
  recipient: string;
  notes: string;
  spentById?: number | null;
  spentByName?: string | null;
  sourceType: string;
  hospitalServiceId?: number | null;
  serviceName?: string | null;
  isInternalService: boolean;
  beforeDiscount?: number | null;
  discountPercent?: number | null;
  afterDiscount?: number | null;
  createdAt: string;
}

export interface DeathExpenseRecord {
  id: number;
  caseId: number;
  expenseType: DeathExpenseType | string;
  amount: number;
  expenseDate: string;
  notes: string;
  createdAt: string;
}

export interface DailyCaseReportRecord {
  id: number;
  caseId: number;
  visitDate: string;
  patientStatus: string;
  completedActions: string;
  newTreatments: string;
  newCosts: number;
  notes: string;
  authorId?: number | null;
  authorName?: string | null;
  createdAt: string;
}

export interface CaseDeathSettlementRecord {
  id: number;
  caseId: number;
  targetCaseId?: number | null;
  actionType: string;
  remainingBeforeDeath: number;
  deathExpensesTotal: number;
  surplusAmount: number;
  deficitAmount: number;
  notes: string;
  createdById?: number | null;
  createdByName?: string | null;
  createdAt: string;
}

export interface CaseRecord {
  id: number;
  caseNumber?: string;
  name: string;
  caseType: CaseType;
  hospital: string;
  branch: string;
  diagnosis: string;
  approvedType: ApprovalType;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
  profileImageUrl?: string | null;
  beneficiaryStatus: BeneficiaryStatus;
  deathDate?: string | null;
  deathNotes?: string | null;
  isPrisoner: boolean;
  prisonInfo?: PrisonInfo;
  createdAt: string;
  approvals?: CaseApprovalRecord[];
  expenses?: CaseExpenseRecord[];
  deathExpenses?: DeathExpenseRecord[];
  dailyReports?: DailyCaseReportRecord[];
  deathSettlement?: CaseDeathSettlementRecord | null;
}

export interface CaseFormValues {
  name: string;
  caseType: CaseType | "";
  hospital: string;
  branch: string;
  diagnosis: string;
  approvedType: ApprovalType | "";
  approvedAmount: string;
  usedAmount: string;
  notes: string;
  profileImageUrl: string;
  beneficiaryStatus: BeneficiaryStatus | "";
  deathDate: string;
  deathNotes: string;
  isPrisoner: boolean;
  prisonName: string;
  prisonCity: string;
  authority: string;
}

export interface CaseApprovalFormValues {
  approvalType: ApprovalType | "";
  amount: string;
  daysCount: string;
  coveredItems: string[];
  hasFinancialCap: boolean;
  reason: string;
  notes: string;
  status: string;
}

export interface CaseExpenseFormValues {
  expenseType: string;
  amount: string;
  expenseDate: string;
  recipient: string;
  notes: string;
  sourceType: string;
  hospitalServiceId: string;
  serviceName: string;
  isInternalService: boolean;
  beforeDiscount: string;
  discountPercent: string;
  afterDiscount: string;
}

export interface DeathRegistrationFormValues {
  deathDate: string;
  deathNotes: string;
  deathExpenses: Array<{
    expenseType: DeathExpenseType | "";
    amount: string;
    expenseDate: string;
    notes: string;
  }>;
  settlementAction: string;
  targetCaseId: string;
  settlementNotes: string;
}

export interface DailyCaseReportFormValues {
  visitDate: string;
  patientStatus: string;
  completedActions: string;
  newTreatments: string;
  newCosts: string;
  notes: string;
}
