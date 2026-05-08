"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { fetchPatients } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type {
  PatientCaseApprovalRecord,
  PatientCaseExpenseRecord,
  PatientCaseRecord,
  PatientRecord,
} from "@/types/patient";

export default function PatientsPage() {
  const { user } = useCurrentUser();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;

    const timerId = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const nextPatients = await fetchPatients(search);
        if (!active) {
          return;
        }
        setPatients(nextPatients);
      } catch (fetchError) {
        if (!active) {
          return;
        }
        setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل المرضى.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [search]);

  const canCreatePatient = !!user && canUserPerform(user, "patients", "create");

  const stats = useMemo(() => {
    const totalCases = patients.reduce((sum, patient) => sum + (patient.cases?.length ?? 0), 0);
    const activeFiles = patients.filter((patient) => (patient.cases?.length ?? 0) > 0).length;
    const totalRemaining = patients.reduce((sum, patient) => {
      const currentCase = getCurrentCase(patient);
      return sum + getFinancialSummary(currentCase).remaining;
    }, 0);

    return {
      totalPatients: patients.length,
      totalCases,
      activeFiles,
      totalRemaining,
    };
  }, [patients]);

  return (
    <ProtectedPage section="patients">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-4xl">
              <p className="text-sm font-bold text-[var(--accent-strong)]">مركز العمل الطبي</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">المرضى والحالات الطبية</h1>
              <p className="mt-4 leading-8 text-[var(--muted)]">
                نقطة العمل اليومية لإدارة المرضى وملفاتهم العلاجية من مكان واحد. افتح ملف المريض
                لتسجيل الاعتمادات والخدمات اليومية والمرفقات والسجل الزمني بدون التنقل بين صفحات
                مشتتة.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/patients"
                className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black transition hover:border-[var(--accent)]/40"
              >
                فتح ملف مريض
              </Link>
              {canCreatePatient ? (
                <Link
                  href="/patients/new"
                  className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-black text-slate-950 shadow-[0_18px_40px_var(--accent-ring)] transition hover:opacity-95"
                >
                  إضافة مريض
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="إجمالي المرضى" value={String(stats.totalPatients)} />
          <StatCard title="ملفات علاجية نشطة" value={String(stats.activeFiles)} />
          <StatCard title="إجمالي الحالات" value={String(stats.totalCases)} />
          <StatCard title="متبقٍ قابل للصرف" value={formatCurrency(stats.totalRemaining)} />
        </section>

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-black">البحث والمتابعة</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                ابحث باسم المريض أو هاتفه، ثم افتح الملف مباشرة لإدارة التشخيص والخدمات اليومية
                والاعتمادات والمصروفات والمرفقات من نفس الصفحة.
              </p>
            </div>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث باسم المريض أو رقم الهاتف"
              className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 lg:max-w-sm"
            />
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل ملفات المرضى..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6">
              {patients.length === 0 ? (
                <EmptyState
                  title="لا توجد نتائج"
                  description="لم يتم العثور على مرضى مطابقين للبحث الحالي."
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {patients.map((patient) => (
                    <PatientCard key={patient.id} patient={patient} />
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </ProtectedPage>
  );
}

function PatientCard({ patient }: { patient: PatientRecord }) {
  const currentCase = getCurrentCase(patient);
  const financial = getFinancialSummary(currentCase);
  const currentDiagnosis =
    currentCase?.disease?.name ||
    currentCase?.diagnosis ||
    currentCase?.caseType ||
    "لا يوجد ملف علاجي بعد";
  const latestService = currentCase?.services?.[0];

  return (
    <article className="rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-5 shadow-[var(--panel-shadow)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-bold text-[var(--accent-strong)]">ملف مريض</p>
          <h3 className="text-2xl font-black">{patient.fullName}</h3>
          <p className="text-sm text-[var(--muted)]">{patient.phone || "بدون هاتف"}</p>
        </div>

        <Link
          href={`/patients/${patient.id}`}
          className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-slate-950 shadow-[0_16px_30px_var(--accent-ring)] transition hover:opacity-95"
        >
          فتح الملف
        </Link>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <InfoBlock label="التشخيص الحالي" value={currentDiagnosis} />
        <InfoBlock label="المستشفى" value={currentCase?.hospital || "-"} />
        <InfoBlock label="إجمالي الاعتماد" value={formatCurrency(financial.approved)} />
        <InfoBlock label="إجمالي المصروف" value={formatCurrency(financial.spent)} />
        <InfoBlock label="المتبقي" value={formatCurrency(financial.remaining)} />
        <InfoBlock label="حالة الملف" value={currentCase?.status || "لم يبدأ"} />
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4">
        <p className="text-xs font-bold text-[var(--muted)]">آخر خدمة</p>
        <p className="mt-2 font-black">
          {latestService?.service?.name || "لا توجد خدمات مسجلة بعد"}
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {latestService?.service?.category || currentCase?.caseType || "ملف علاجي عام"}
        </p>
      </div>
    </article>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black leading-7">{value}</p>
    </div>
  );
}

function getCurrentCase(patient: PatientRecord): PatientCaseRecord | undefined {
  return patient.cases?.[0];
}

function getFinancialSummary(patientCase?: PatientCaseRecord) {
  const approved = sumAmounts(patientCase?.approvals);
  const spent = sumTotals(patientCase?.expenses);
  const fallbackApproved = patientCase?.approvedAmount ?? 0;
  const fallbackSpent = patientCase?.spentAmount ?? 0;
  const finalApproved = approved > 0 ? approved : fallbackApproved;
  const finalSpent = spent > 0 ? spent : fallbackSpent;

  return {
    approved: finalApproved,
    spent: finalSpent,
    remaining: finalApproved - finalSpent,
  };
}

function sumAmounts(items?: PatientCaseApprovalRecord[]) {
  return items?.reduce((sum, item) => sum + (item.amount || 0), 0) ?? 0;
}

function sumTotals(items?: PatientCaseExpenseRecord[]) {
  return items?.reduce((sum, item) => sum + (item.total || item.amount || 0), 0) ?? 0;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}
