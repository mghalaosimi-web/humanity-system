"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CaseChatPanel from "@/components/chat/case-chat-panel";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import {
  createCaseApproval,
  createCaseExpense,
  createDailyCaseReport,
  createDeathExpense,
  fetchCaseById,
  upsertCaseSettlement,
} from "@/lib/api-client";
import { formatCurrency, getCaseRemainingAmount } from "@/lib/cases";
import { useCurrentUser } from "@/providers/current-user-provider";
import {
  APPROVAL_COVERAGE_ITEMS,
  APPROVAL_TYPES,
  CASE_EXPENSE_TYPES,
  DEATH_EXPENSE_TYPES,
  type CaseApprovalFormValues,
  type CaseApprovalRecord,
  type CaseExpenseFormValues,
  type CaseExpenseRecord,
  type CaseRecord,
  type DailyCaseReportFormValues,
  type DailyCaseReportRecord,
  type DeathExpenseRecord,
  type DeathRegistrationFormValues,
} from "@/types/case";

const emptyApprovalForm: CaseApprovalFormValues = {
  approvalType: "",
  amount: "",
  daysCount: "",
  coveredItems: [],
  hasFinancialCap: true,
  reason: "",
  notes: "",
  status: "نشط",
};

const emptyExpenseForm: CaseExpenseFormValues = {
  expenseType: "",
  amount: "",
  expenseDate: "",
  recipient: "",
  notes: "",
  sourceType: "manual",
  hospitalServiceId: "",
  serviceName: "",
  isInternalService: false,
  beforeDiscount: "",
  discountPercent: "30",
  afterDiscount: "",
};

const emptyDeathForm: DeathRegistrationFormValues = {
  deathDate: "",
  deathNotes: "",
  deathExpenses: [
    {
      expenseType: "",
      amount: "",
      expenseDate: "",
      notes: "",
    },
  ],
  settlementAction: "return_to_fund",
  targetCaseId: "",
  settlementNotes: "",
};

const emptyDailyReportForm: DailyCaseReportFormValues = {
  visitDate: "",
  patientStatus: "",
  completedActions: "",
  newTreatments: "",
  newCosts: "",
  notes: "",
};

const CASE_TABS = [
  { key: "details", label: "تفاصيل الحالة" },
  { key: "chat", label: "الدردشة" },
] as const;

type CaseTabKey = (typeof CASE_TABS)[number]["key"];

export default function CaseDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [caseId, setCaseId] = useState<number | null>(null);
  const [record, setRecord] = useState<CaseRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<CaseTabKey>("details");
  const [approvalForm, setApprovalForm] = useState(emptyApprovalForm);
  const [expenseForm, setExpenseForm] = useState(emptyExpenseForm);
  const [deathForm, setDeathForm] = useState(emptyDeathForm);
  const [dailyForm, setDailyForm] = useState(emptyDailyReportForm);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const resolved = await params;
      const numericId = Number(resolved.id);
      setCaseId(numericId);
      const nextRecord = await fetchCaseById(numericId);
      if (!active) {
        return;
      }

      setRecord(nextRecord);
      setIsLoading(false);
    };

    void load();

    return () => {
      active = false;
    };
  }, [params]);

  const remainingBeforeDeath = record ? getCaseRemainingAmount(record) ?? 0 : 0;
  const totalDeathExpenses = useMemo(
    () => (record?.deathExpenses ?? []).reduce((sum, item) => sum + item.amount, 0),
    [record],
  );
  const deathSurplus = Math.max(remainingBeforeDeath - totalDeathExpenses, 0);
  const deathDeficit = Math.max(totalDeathExpenses - remainingBeforeDeath, 0);

  if (isLoading || !record || caseId === null) {
    return (
      <ProtectedPage section="cases">
        <div className="page-shell">
          <LoadingBlock label="جارٍ تحميل ملف الحالة..." />
        </div>
      </ProtectedPage>
    );
  }

  const refresh = async () => {
    const nextRecord = await fetchCaseById(caseId);
    setRecord(nextRecord);
  };

  const saveApproval = async () => {
    try {
      await createCaseApproval(caseId, {
        approvalType: approvalForm.approvalType,
        amount: approvalForm.amount ? Number(approvalForm.amount) : null,
        daysCount: approvalForm.daysCount ? Number(approvalForm.daysCount) : null,
        coveredItems: approvalForm.coveredItems,
        hasFinancialCap: approvalForm.hasFinancialCap,
        reason: approvalForm.reason,
        notes: approvalForm.notes,
        status: approvalForm.status,
      });
      setApprovalForm(emptyApprovalForm);
      await refresh();
      toast.success("تمت إضافة اعتماد", "تم تسجيل اعتماد جديد للحالة.");
    } catch (error) {
      toast.error("تعذر إضافة الاعتماد", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    }
  };

  const saveExpense = async () => {
    try {
      await createCaseExpense(caseId, {
        expenseType: expenseForm.expenseType,
        amount: Number(expenseForm.amount || 0),
        expenseDate: expenseForm.expenseDate,
        recipient: expenseForm.recipient,
        notes: expenseForm.notes,
        sourceType: expenseForm.sourceType,
        hospitalServiceId: expenseForm.hospitalServiceId || null,
        serviceName: expenseForm.serviceName || null,
        isInternalService: expenseForm.isInternalService,
        beforeDiscount: expenseForm.beforeDiscount || null,
        discountPercent: expenseForm.discountPercent || null,
        afterDiscount: expenseForm.afterDiscount || null,
      });
      setExpenseForm(emptyExpenseForm);
      await refresh();
      toast.success("تمت إضافة مصروف", "تم تسجيل المصروف الجديد بنجاح.");
    } catch (error) {
      toast.error("تعذر إضافة المصروف", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    }
  };

  const saveDeath = async () => {
    try {
      for (const item of deathForm.deathExpenses) {
        if (!item.expenseType || !item.amount) {
          continue;
        }

        await createDeathExpense(caseId, {
          expenseType: item.expenseType,
          amount: Number(item.amount),
          expenseDate: item.expenseDate,
          notes: item.notes,
        });
      }

      await upsertCaseSettlement(caseId, {
        actionType: deathForm.settlementAction,
        targetCaseId: deathForm.targetCaseId || null,
        remainingBeforeDeath,
        deathExpensesTotal: deathForm.deathExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
        surplusAmount: Math.max(
          remainingBeforeDeath -
            deathForm.deathExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
          0,
        ),
        deficitAmount: Math.max(
          deathForm.deathExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0) - remainingBeforeDeath,
          0,
        ),
        notes: deathForm.settlementNotes,
      });

      setDeathForm(emptyDeathForm);
      await refresh();
      toast.success("تم تسجيل الوفاة", "تم حفظ مصروفات الوفاة والتسوية المالية.");
    } catch (error) {
      toast.error("تعذر تسجيل الوفاة", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    }
  };

  const saveDailyReport = async () => {
    try {
      await createDailyCaseReport(caseId, {
        visitDate: dailyForm.visitDate,
        patientStatus: dailyForm.patientStatus,
        completedActions: dailyForm.completedActions,
        newTreatments: dailyForm.newTreatments,
        newCosts: Number(dailyForm.newCosts || 0),
        notes: dailyForm.notes,
      });
      setDailyForm(emptyDailyReportForm);
      await refresh();
      toast.success("تم إضافة التقرير اليومي", "تم حفظ تقرير الزيارة اليومية بنجاح.");
    } catch (error) {
      toast.error("تعذر إضافة التقرير", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    }
  };

  return (
    <ProtectedPage section="cases">
      <div className="page-shell space-y-8">
        <section className="hero-panel rounded-[2rem] p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent)]">تفاصيل الحالة</p>
              <h1 className="mt-2 text-3xl font-black">{record.name}</h1>
              <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
                {record.caseNumber} - {record.caseType} - {record.hospital} - {record.branch}
              </p>
            </div>
            <Link
              href="/cases"
              className="rounded-2xl border border-[var(--border-color)] px-4 py-3 text-sm font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
            >
              العودة إلى الحالات
            </Link>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="إجمالي الاعتمادات" value={formatCurrency(record.approvals?.reduce((sum, item) => sum + (item.amount ?? 0), 0) || record.approvedAmount)} />
          <MetricCard title="إجمالي المصروف" value={formatCurrency(record.usedAmount)} />
          <MetricCard title="المتبقي" value={formatCurrency(getCaseRemainingAmount(record) ?? 0)} />
          <MetricCard title="مصاريف الوفاة" value={formatCurrency(totalDeathExpenses)} />
          <MetricCard title="الفائض / العجز" value={formatCurrency(deathSurplus || deathDeficit)} />
        </section>

        <section className="flex flex-wrap gap-3">
          {CASE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
                activeTab === tab.key
                  ? "bg-[var(--accent)] text-slate-950 shadow-[0_10px_30px_var(--accent-ring)]"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </section>

        {activeTab === "details" ? (
          <>
        <section className="grid gap-6 xl:grid-cols-2">
          <Panel title="إضافة اعتماد جديد">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="نوع الاعتماد">
                <select
                  value={approvalForm.approvalType}
                  onChange={(event) => setApprovalForm((current) => ({ ...current, approvalType: event.target.value as CaseApprovalFormValues["approvalType"] }))}
                  className="field-control"
                >
                  <option value="">اختر</option>
                  {APPROVAL_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="المبلغ">
                <input value={approvalForm.amount} onChange={(event) => setApprovalForm((current) => ({ ...current, amount: event.target.value }))} className="field-control" />
              </Field>
              <Field label="عدد الأيام">
                <input value={approvalForm.daysCount} onChange={(event) => setApprovalForm((current) => ({ ...current, daysCount: event.target.value }))} className="field-control" />
              </Field>
              <Field label="سبب الاعتماد">
                <input value={approvalForm.reason} onChange={(event) => setApprovalForm((current) => ({ ...current, reason: event.target.value }))} className="field-control" />
              </Field>
              <Field label="البنود المشمولة" className="md:col-span-2">
                <div className="grid gap-2 sm:grid-cols-3">
                  {APPROVAL_COVERAGE_ITEMS.map((item) => (
                    <label key={item} className="flex items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={approvalForm.coveredItems.includes(item)}
                        onChange={(event) =>
                          setApprovalForm((current) => ({
                            ...current,
                            coveredItems: event.target.checked
                              ? [...current.coveredItems, item]
                              : current.coveredItems.filter((entry) => entry !== item),
                          }))
                        }
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="ملاحظات" className="md:col-span-2">
                <textarea value={approvalForm.notes} onChange={(event) => setApprovalForm((current) => ({ ...current, notes: event.target.value }))} className="field-control min-h-28" />
              </Field>
            </div>
            <button type="button" onClick={() => void saveApproval()} className="accent-button mt-4 rounded-2xl px-5 py-3 font-black">
              إضافة اعتماد
            </button>

            <DataList
              items={record.approvals ?? []}
              renderItem={(item: CaseApprovalRecord) => (
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black">{item.approvalNumber}</p>
                      <p className="text-sm text-[var(--text-muted)]">
                        {item.approvalType} - {item.reason}
                      </p>
                    </div>
                    <span className="text-sm font-black text-[var(--accent)]">
                      {item.amount === null ? "بدون سقف" : formatCurrency(item.amount)}
                    </span>
                  </div>
                </div>
              )}
            />
          </Panel>

          <Panel title="المصروفات والخدمات">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="نوع المصروف">
                <select
                  value={expenseForm.expenseType}
                  onChange={(event) => setExpenseForm((current) => ({ ...current, expenseType: event.target.value }))}
                  className="field-control"
                >
                  <option value="">اختر</option>
                  {CASE_EXPENSE_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="المبلغ">
                <input value={expenseForm.amount} onChange={(event) => setExpenseForm((current) => ({ ...current, amount: event.target.value }))} className="field-control" />
              </Field>
              <Field label="التاريخ">
                <input type="date" value={expenseForm.expenseDate} onChange={(event) => setExpenseForm((current) => ({ ...current, expenseDate: event.target.value }))} className="field-control" />
              </Field>
              <Field label="المستلم">
                <input value={expenseForm.recipient} onChange={(event) => setExpenseForm((current) => ({ ...current, recipient: event.target.value }))} className="field-control" />
              </Field>
              <Field label="مصدر الخدمة">
                <select
                  value={expenseForm.sourceType}
                  onChange={(event) => setExpenseForm((current) => ({ ...current, sourceType: event.target.value }))}
                  className="field-control"
                >
                  <option value="internal">داخل المستشفى</option>
                  <option value="outside">خارج المستشفى</option>
                  <option value="manual">يدوي</option>
                </select>
              </Field>
              <Field label="اسم الخدمة / الجهة">
                <input value={expenseForm.serviceName} onChange={(event) => setExpenseForm((current) => ({ ...current, serviceName: event.target.value }))} className="field-control" />
              </Field>
              <Field label="السعر قبل الخصم">
                <input value={expenseForm.beforeDiscount} onChange={(event) => setExpenseForm((current) => ({ ...current, beforeDiscount: event.target.value }))} className="field-control" />
              </Field>
              <Field label="نسبة الخصم">
                <input value={expenseForm.discountPercent} onChange={(event) => setExpenseForm((current) => ({ ...current, discountPercent: event.target.value }))} className="field-control" />
              </Field>
              <Field label="السعر بعد الخصم">
                <input value={expenseForm.afterDiscount} onChange={(event) => setExpenseForm((current) => ({ ...current, afterDiscount: event.target.value }))} className="field-control" />
              </Field>
              <Field label="ملاحظات" className="md:col-span-2">
                <textarea value={expenseForm.notes} onChange={(event) => setExpenseForm((current) => ({ ...current, notes: event.target.value }))} className="field-control min-h-28" />
              </Field>
            </div>
            <button type="button" onClick={() => void saveExpense()} className="accent-button mt-4 rounded-2xl px-5 py-3 font-black">
              إضافة مصروف
            </button>

            <DataList
              items={record.expenses ?? []}
              renderItem={(item: CaseExpenseRecord) => (
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black">{item.expenseType}</p>
                      <p className="text-sm text-[var(--text-muted)]">
                        {item.serviceName || item.recipient || "مصروف عام"}
                      </p>
                    </div>
                    <span className="text-sm font-black text-[var(--accent)]">{formatCurrency(item.amount)}</span>
                  </div>
                </div>
              )}
            />
          </Panel>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <Panel title="تسجيل وفاة وتسوية مالية">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="تاريخ الوفاة">
                <input type="date" value={deathForm.deathDate} onChange={(event) => setDeathForm((current) => ({ ...current, deathDate: event.target.value }))} className="field-control" />
              </Field>
              <Field label="ملاحظات الوفاة">
                <textarea value={deathForm.deathNotes} onChange={(event) => setDeathForm((current) => ({ ...current, deathNotes: event.target.value }))} className="field-control min-h-24" />
              </Field>
            </div>
            <div className="mt-4 space-y-3">
              {deathForm.deathExpenses.map((item, index) => (
                <div key={index} className="grid gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 md:grid-cols-4">
                  <select
                    value={item.expenseType}
                    onChange={(event) =>
                      setDeathForm((current) => ({
                        ...current,
                        deathExpenses: current.deathExpenses.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, expenseType: event.target.value as DeathRegistrationFormValues["deathExpenses"][number]["expenseType"] } : entry,
                        ),
                      }))
                    }
                    className="field-control"
                  >
                    <option value="">نوع المصروف</option>
                    {DEATH_EXPENSE_TYPES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <input
                    value={item.amount}
                    onChange={(event) =>
                      setDeathForm((current) => ({
                        ...current,
                        deathExpenses: current.deathExpenses.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, amount: event.target.value } : entry,
                        ),
                      }))
                    }
                    placeholder="المبلغ"
                    className="field-control"
                  />
                  <input
                    type="date"
                    value={item.expenseDate}
                    onChange={(event) =>
                      setDeathForm((current) => ({
                        ...current,
                        deathExpenses: current.deathExpenses.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, expenseDate: event.target.value } : entry,
                        ),
                      }))
                    }
                    className="field-control"
                  />
                  <input
                    value={item.notes}
                    onChange={(event) =>
                      setDeathForm((current) => ({
                        ...current,
                        deathExpenses: current.deathExpenses.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, notes: event.target.value } : entry,
                        ),
                      }))
                    }
                    placeholder="ملاحظات"
                    className="field-control"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setDeathForm((current) => ({
                  ...current,
                  deathExpenses: [
                    ...current.deathExpenses,
                    { expenseType: "", amount: "", expenseDate: "", notes: "" },
                  ],
                }))
              }
              className="mt-4 rounded-2xl border border-[var(--border-color)] px-4 py-3 text-sm font-bold text-[var(--text-muted)]"
            >
              إضافة بند وفاة
            </button>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <MetricCard title="المتبقي قبل الوفاة" value={formatCurrency(remainingBeforeDeath)} />
              <MetricCard title="مصاريف الوفاة" value={formatCurrency(totalDeathExpenses)} />
              <MetricCard title="فائض / عجز" value={formatCurrency(deathSurplus || deathDeficit)} />
            </div>
            <button type="button" onClick={() => void saveDeath()} className="accent-button mt-4 rounded-2xl px-5 py-3 font-black">
              تسجيل الوفاة والتسوية
            </button>

            <DataList
              items={record.deathExpenses ?? []}
              renderItem={(item: DeathExpenseRecord) => (
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black">{item.expenseType}</p>
                      <p className="text-sm text-[var(--text-muted)]">{item.notes || "بدون ملاحظات"}</p>
                    </div>
                    <span className="text-sm font-black text-[var(--accent)]">{formatCurrency(item.amount)}</span>
                  </div>
                </div>
              )}
            />
          </Panel>

          <Panel title="التقارير اليومية">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="تاريخ الزيارة">
                <input type="date" value={dailyForm.visitDate} onChange={(event) => setDailyForm((current) => ({ ...current, visitDate: event.target.value }))} className="field-control" />
              </Field>
              <Field label="حالة المريض اليوم">
                <input value={dailyForm.patientStatus} onChange={(event) => setDailyForm((current) => ({ ...current, patientStatus: event.target.value }))} className="field-control" />
              </Field>
              <Field label="ما تم إنجازه" className="md:col-span-2">
                <textarea value={dailyForm.completedActions} onChange={(event) => setDailyForm((current) => ({ ...current, completedActions: event.target.value }))} className="field-control min-h-24" />
              </Field>
              <Field label="الفحوصات أو العلاجات الجديدة" className="md:col-span-2">
                <textarea value={dailyForm.newTreatments} onChange={(event) => setDailyForm((current) => ({ ...current, newTreatments: event.target.value }))} className="field-control min-h-24" />
              </Field>
              <Field label="التكاليف الجديدة">
                <input value={dailyForm.newCosts} onChange={(event) => setDailyForm((current) => ({ ...current, newCosts: event.target.value }))} className="field-control" />
              </Field>
              <Field label="اسم الموظف الكاتب">
                <input value={user?.name ?? ""} disabled className="field-control opacity-70" />
              </Field>
              <Field label="ملاحظات" className="md:col-span-2">
                <textarea value={dailyForm.notes} onChange={(event) => setDailyForm((current) => ({ ...current, notes: event.target.value }))} className="field-control min-h-24" />
              </Field>
            </div>
            <button type="button" onClick={() => void saveDailyReport()} className="accent-button mt-4 rounded-2xl px-5 py-3 font-black">
              إضافة تقرير يومي
            </button>

            <DataList
              items={record.dailyReports ?? []}
              renderItem={(item: DailyCaseReportRecord) => (
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black">{new Date(item.visitDate).toLocaleDateString("ar-YE")}</p>
                      <p className="text-sm text-[var(--text-muted)]">{item.patientStatus}</p>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">{item.authorName ?? "غير محدد"}</span>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">{item.completedActions}</p>
                </div>
              )}
            />
          </Panel>
        </section>
          </>
        ) : null}

        {activeTab === "chat" ? (
          <section>
            <Panel title="الدردشة">
              <CaseChatPanel caseId={caseId} />
            </Panel>
          </section>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <h2 className="text-2xl font-black">{title}</h2>
      <div className="mt-6 space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      <p className="mt-2 text-xl font-black">{value}</p>
    </div>
  );
}

function DataList<T>({
  items,
  renderItem,
}: {
  items: T[];
  renderItem: (item: T) => React.ReactNode;
}) {
  if (!items.length) {
    return <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-5 text-center text-sm text-[var(--text-muted)]">لا توجد بيانات بعد.</div>;
  }

  return <div className="space-y-3">{items.map(renderItem)}</div>;
}
