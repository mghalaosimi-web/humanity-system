"use client";

import { use, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { fetchPatientById } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { PatientCaseRecord, PatientRecord } from "@/types/patient";

type NewCaseForm = {
  caseType: string;
  hospital: string;
  doctor: string;
  estimatedCost: string;
  sponsor: string;
};

type ApprovalForm = {
  type: string;
  amount: string;
  hasLimit: boolean;
  dayLimit: string;
  reason: string;
  notes: string;
};

type ExpenseForm = {
  category: string;
  description: string;
  amount: string;
  quantity: string;
  source: string;
  notes: string;
};

const defaultCaseForm: NewCaseForm = {
  caseType: "علاج",
  hospital: "",
  doctor: "",
  estimatedCost: "",
  sponsor: "",
};

const defaultApprovalForm: ApprovalForm = {
  type: "سقف مالي",
  amount: "",
  hasLimit: true,
  dayLimit: "",
  reason: "",
  notes: "",
};

const defaultExpenseForm: ExpenseForm = {
  category: "علاج",
  description: "",
  amount: "",
  quantity: "1",
  source: "internal",
  notes: "",
};

export default function PatientDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNewCaseModal, setShowNewCaseModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [newCaseForm, setNewCaseForm] = useState<NewCaseForm>(defaultCaseForm);
  const [approvalForm, setApprovalForm] = useState<ApprovalForm>(defaultApprovalForm);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(defaultExpenseForm);
  const [submitting, setSubmitting] = useState(false);

  const canCreateCases = !!user && canUserPerform(user, "cases", "create");
  const canManageFinance = !!user && canUserPerform(user, "finance", "create");

  const loadPatient = async () => {
    setLoading(true);
    setError("");

    try {
      const nextPatient = await fetchPatientById(Number(resolvedParams.id));
      setPatient(nextPatient);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "تعذر تحميل المريض.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPatient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedParams.id]);

  const totals = useMemo(() => {
    const cases = patient?.cases ?? [];
    return {
      totalCases: cases.length,
      totalApproved: cases.reduce((sum, item) => sum + (item.approvedAmount ?? 0), 0),
      totalSpent: cases.reduce((sum, item) => sum + (item.spentAmount ?? 0), 0),
      totalRemaining: cases.reduce((sum, item) => sum + (item.remainingAmount ?? 0), 0),
    };
  }, [patient]);

  const openApprovalModal = (caseId: number) => {
    setActiveCaseId(caseId);
    setApprovalForm(defaultApprovalForm);
    setShowApprovalModal(true);
  };

  const openExpenseModal = (caseId: number) => {
    setActiveCaseId(caseId);
    setExpenseForm(defaultExpenseForm);
    setShowExpenseModal(true);
  };

  const handleCreateCase = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!patient) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/patient-cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCaseForm,
          patientId: patient.id,
          estimatedCost: Number(newCaseForm.estimatedCost || 0),
        }),
      });

      const payload = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إنشاء الحالة.");
      }

      toast.success("تم إنشاء الحالة", payload.message || "أصبحت الحالة ضمن ملف المريض.");
      setShowNewCaseModal(false);
      setNewCaseForm(defaultCaseForm);
      await loadPatient();
    } catch (submitError) {
      toast.error(
        "فشل إنشاء الحالة",
        submitError instanceof Error ? submitError.message : "تعذر إنشاء الحالة.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddApproval = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeCaseId) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/patient-cases/${activeCaseId}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...approvalForm,
          amount: Number(approvalForm.amount || 0),
          dayLimit: approvalForm.dayLimit ? Number(approvalForm.dayLimit) : null,
        }),
      });

      const payload = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إضافة الاعتماد.");
      }

      toast.success("تمت إضافة الاعتماد", payload.message || "تم تحديث الحالة.");
      setShowApprovalModal(false);
      await loadPatient();
    } catch (submitError) {
      toast.error(
        "فشل إضافة الاعتماد",
        submitError instanceof Error ? submitError.message : "تعذر إضافة الاعتماد.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeCaseId) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/patient-cases/${activeCaseId}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...expenseForm,
          amount: Number(expenseForm.amount || 0),
          quantity: Number(expenseForm.quantity || 1),
        }),
      });

      const payload = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إضافة المصروف.");
      }

      toast.success("تم تسجيل المصروف", payload.message || "تم تحديث الحالة.");
      setShowExpenseModal(false);
      await loadPatient();
    } catch (submitError) {
      toast.error(
        "فشل تسجيل المصروف",
        submitError instanceof Error ? submitError.message : "تعذر تسجيل المصروف.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ProtectedPage section="patients">
        <LoadingBlock label="جارٍ تحميل ملف المريض..." />
      </ProtectedPage>
    );
  }

  if (error || !patient) {
    return (
      <ProtectedPage section="patients">
        <div className="page-shell">
          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-center text-rose-200">
            {error || "تعذر العثور على المريض."}
          </div>
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="patients">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">ملف مريض</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">{patient.fullName}</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                متابعة بيانات المريض، الحالات الطبية، الاعتمادات، المصروفات، والتسلسل
                الزمني لكل حالة.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {canCreateCases ? (
                <button
                  type="button"
                  onClick={() => setShowNewCaseModal(true)}
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:opacity-95"
                >
                  إضافة حالة
                </button>
              ) : null}
              <Link
                href="/patients"
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black"
              >
                رجوع إلى المرضى
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="glass-panel p-6">
            <h2 className="text-2xl font-black">البيانات الأساسية</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <InfoCard label="الهاتف" value={patient.phone || "-"} />
              <InfoCard label="العمر" value={patient.age ? `${patient.age} سنة` : "-"} />
              <InfoCard label="النوع" value={patient.gender || "-"} />
              <InfoCard label="المدينة" value={patient.city || "-"} />
              <InfoCard label="المرافق" value={patient.companionName || "-"} />
              <InfoCard label="هاتف المرافق" value={patient.companionPhone || "-"} />
            </div>
            {patient.notes ? (
              <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                {patient.notes}
              </div>
            ) : null}
          </div>

          <div className="glass-panel p-6">
            <h2 className="text-2xl font-black">ملخص مالي وطبي</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <InfoCard label="عدد الحالات" value={String(totals.totalCases)} />
              <InfoCard label="إجمالي الاعتماد" value={formatCurrency(totals.totalApproved)} />
              <InfoCard label="إجمالي المصروف" value={formatCurrency(totals.totalSpent)} />
              <InfoCard label="المتبقي" value={formatCurrency(totals.totalRemaining)} />
            </div>
          </div>
        </section>

        <section className="glass-panel p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black">الحالات الطبية</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                كل حالة تعرض بياناتها الأساسية وأثرها المالي والزمني.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            {(patient.cases ?? []).length === 0 ? (
              <EmptyState
                title="لا توجد حالات مرتبطة"
                description="يمكنك إضافة أول حالة للمريض من زر إضافة حالة."
              />
            ) : (
              (patient.cases ?? []).map((item) => (
                <CaseCard
                  key={item.id}
                  item={item}
                  canManageFinance={canManageFinance}
                  onAddApproval={() => openApprovalModal(item.id)}
                  onAddExpense={() => openExpenseModal(item.id)}
                />
              ))
            )}
          </div>
        </section>

        {showNewCaseModal ? (
          <ModalShell title="إضافة حالة جديدة" onClose={() => setShowNewCaseModal(false)}>
            <form onSubmit={handleCreateCase} className="space-y-4">
              <FormField
                label="نوع الحالة"
                value={newCaseForm.caseType}
                onChange={(value) => setNewCaseForm((current) => ({ ...current, caseType: value }))}
              />
              <FormField
                label="المستشفى"
                value={newCaseForm.hospital}
                onChange={(value) => setNewCaseForm((current) => ({ ...current, hospital: value }))}
              />
              <FormField
                label="الطبيب"
                value={newCaseForm.doctor}
                onChange={(value) => setNewCaseForm((current) => ({ ...current, doctor: value }))}
              />
              <FormField
                label="التكلفة التقديرية"
                type="number"
                value={newCaseForm.estimatedCost}
                onChange={(value) =>
                  setNewCaseForm((current) => ({ ...current, estimatedCost: value }))
                }
              />
              <FormField
                label="الجهة الداعمة"
                value={newCaseForm.sponsor}
                onChange={(value) => setNewCaseForm((current) => ({ ...current, sponsor: value }))}
              />
              <ModalActions
                submitting={submitting}
                submitLabel="حفظ الحالة"
                onCancel={() => setShowNewCaseModal(false)}
              />
            </form>
          </ModalShell>
        ) : null}

        {showApprovalModal ? (
          <ModalShell title="إضافة اعتماد" onClose={() => setShowApprovalModal(false)}>
            <form onSubmit={handleAddApproval} className="space-y-4">
              <FormField
                label="نوع الاعتماد"
                value={approvalForm.type}
                onChange={(value) => setApprovalForm((current) => ({ ...current, type: value }))}
              />
              <FormField
                label="المبلغ"
                type="number"
                value={approvalForm.amount}
                onChange={(value) => setApprovalForm((current) => ({ ...current, amount: value }))}
              />
              <FormField
                label="حد الأيام"
                type="number"
                value={approvalForm.dayLimit}
                onChange={(value) => setApprovalForm((current) => ({ ...current, dayLimit: value }))}
              />
              <FormField
                label="السبب"
                value={approvalForm.reason}
                onChange={(value) => setApprovalForm((current) => ({ ...current, reason: value }))}
              />
              <FormField
                label="ملاحظات"
                value={approvalForm.notes}
                onChange={(value) => setApprovalForm((current) => ({ ...current, notes: value }))}
              />
              <ModalActions
                submitting={submitting}
                submitLabel="حفظ الاعتماد"
                onCancel={() => setShowApprovalModal(false)}
              />
            </form>
          </ModalShell>
        ) : null}

        {showExpenseModal ? (
          <ModalShell title="تسجيل مصروف" onClose={() => setShowExpenseModal(false)}>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <FormField
                label="التصنيف"
                value={expenseForm.category}
                onChange={(value) => setExpenseForm((current) => ({ ...current, category: value }))}
              />
              <FormField
                label="الوصف"
                value={expenseForm.description}
                onChange={(value) =>
                  setExpenseForm((current) => ({ ...current, description: value }))
                }
              />
              <FormField
                label="المبلغ"
                type="number"
                value={expenseForm.amount}
                onChange={(value) => setExpenseForm((current) => ({ ...current, amount: value }))}
              />
              <FormField
                label="الكمية"
                type="number"
                value={expenseForm.quantity}
                onChange={(value) =>
                  setExpenseForm((current) => ({ ...current, quantity: value }))
                }
              />
              <FormField
                label="المصدر"
                value={expenseForm.source}
                onChange={(value) => setExpenseForm((current) => ({ ...current, source: value }))}
              />
              <FormField
                label="ملاحظات"
                value={expenseForm.notes}
                onChange={(value) => setExpenseForm((current) => ({ ...current, notes: value }))}
              />
              <ModalActions
                submitting={submitting}
                submitLabel="حفظ المصروف"
                onCancel={() => setShowExpenseModal(false)}
              />
            </form>
          </ModalShell>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function CaseCard({
  item,
  canManageFinance,
  onAddApproval,
  onAddExpense,
}: {
  item: PatientCaseRecord;
  canManageFinance: boolean;
  onAddApproval: () => void;
  onAddExpense: () => void;
}) {
  return (
    <div className="rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-3 py-1 text-xs font-black text-[var(--accent)]">
              {item.status}
            </span>
            <span className="text-sm text-[var(--muted)]">{item.caseType}</span>
          </div>
          <h3 className="mt-3 text-xl font-black">{item.hospital || "بدون مستشفى محدد"}</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            الطبيب: {item.doctor || "-"} | الجهة الداعمة: {item.sponsor || "-"}
          </p>
        </div>

        {canManageFinance ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAddApproval}
              className="rounded-xl border border-amber-500/30 px-3 py-2 text-xs font-black text-amber-300 transition hover:bg-amber-500/10"
            >
              إضافة اعتماد
            </button>
            <button
              type="button"
              onClick={onAddExpense}
              className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/10"
            >
              تسجيل مصروف
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <InfoCard label="التكلفة التقديرية" value={formatCurrency(item.estimatedCost)} />
        <InfoCard label="إجمالي الاعتماد" value={formatCurrency(item.approvedAmount)} />
        <InfoCard label="إجمالي المصروف" value={formatCurrency(item.spentAmount)} />
        <InfoCard label="المتبقي" value={formatCurrency(item.remainingAmount)} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <CaseSubList
          title="الاعتمادات"
          rows={(item.approvals ?? []).map((approval) => ({
            title: approval.type,
            subtitle: approval.reason || approval.approvalNumber || "بدون ملاحظات",
            value: formatCurrency(approval.amount),
          }))}
          emptyLabel="لا توجد اعتمادات بعد."
        />
        <CaseSubList
          title="المصروفات"
          rows={(item.expenses ?? []).map((expense) => ({
            title: expense.category,
            subtitle: expense.description || expense.source || "بدون وصف",
            value: formatCurrency(expense.total),
          }))}
          emptyLabel="لا توجد مصروفات بعد."
        />
        <CaseSubList
          title="الخط الزمني"
          rows={(item.timelines ?? []).map((timeline) => ({
            title: timeline.action,
            subtitle: timeline.description || new Date(timeline.createdAt).toLocaleString("ar-YE"),
            value: "",
          }))}
          emptyLabel="لا توجد أحداث بعد."
        />
      </div>
    </div>
  );
}

function CaseSubList({
  title,
  rows,
  emptyLabel,
}: {
  title: string;
  rows: Array<{ title: string; subtitle: string; value: string }>;
  emptyLabel: string;
}) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-black text-[var(--accent)]">{title}</h4>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-sm text-[var(--muted)]">
          {emptyLabel}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div
              key={`${row.title}-${row.subtitle}-${index}`}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black">{row.title}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.subtitle}</p>
                </div>
                {row.value ? <span className="text-sm font-black">{row.value}</span> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <h3 className="mt-2 font-black">{value}</h3>
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-sm font-black"
          >
            إغلاق
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[var(--muted)]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60"
      />
    </label>
  );
}

function ModalActions({
  submitting,
  submitLabel,
  onCancel,
}: {
  submitting: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex justify-end gap-3 pt-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black"
      >
        إلغاء
      </button>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-black text-slate-950 disabled:opacity-60"
      >
        {submitting ? "جارٍ الحفظ..." : submitLabel}
      </button>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}
