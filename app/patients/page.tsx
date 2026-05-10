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
  const [searchName, setSearchName] = useState("");
  const [searchPhone, setSearchPhone] = useState("");
  const [debouncedSearchName, setDebouncedSearchName] = useState("");
  const [debouncedSearchPhone, setDebouncedSearchPhone] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [hospitalFilter, setHospitalFilter] = useState("");
  const [withoutCaseOnly, setWithoutCaseOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPatients = async () => {
      setLoading(true);
      setError("");

      try {
        const nextPatients = await fetchPatients();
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
    };

    void loadPatients();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchName(searchName);
      setDebouncedSearchPhone(searchPhone);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchName, searchPhone]);

  const canCreatePatient = !!user && canUserPerform(user, "patients", "create");
  const canViewInvoice =
    !!user && (canUserPerform(user, "finance", "read") || canUserPerform(user, "reports", "read"));
  const canAddServices =
    !!user &&
    (canUserPerform(user, "cases", "create") ||
      canUserPerform(user, "hospitalServices", "create") ||
      canUserPerform(user, "cases", "update"));

  const filterOptions = useMemo(() => {
    const cities = Array.from(new Set(patients.map((patient) => patient.city).filter(Boolean))).sort();
    const hospitals = Array.from(
      new Set(patients.map((patient) => getCurrentCase(patient)?.hospital).filter(Boolean)),
    ).sort();
    const statuses = Array.from(
      new Set(patients.map((patient) => getCurrentCase(patient)?.status).filter(Boolean)),
    ).sort();

    return { cities, hospitals, statuses };
  }, [patients]);

  const filteredPatients = useMemo(() => {
    return patients.filter((patient) => {
      const currentCase = getCurrentCase(patient);
      const normalizedName = debouncedSearchName.trim().toLowerCase();
      const normalizedPhone = debouncedSearchPhone.trim().toLowerCase();
      const diagnosis = (
        currentCase?.disease?.name ||
        currentCase?.diagnosis ||
        currentCase?.caseType ||
        ""
      ).toLowerCase();
      const hospital = (currentCase?.hospital || "").toLowerCase();
      const doctor = (currentCase?.doctor || "").toLowerCase();
      const caseId = String(currentCase?.id || "");
      const searchableText = [
        patient.fullName,
        patient.phone,
        diagnosis,
        hospital,
        doctor,
        caseId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (normalizedName && !searchableText.includes(normalizedName)) {
        return false;
      }

      if (
        normalizedPhone &&
        ![(patient.phone || "").toLowerCase(), caseId, diagnosis, hospital, doctor]
          .join(" ")
          .includes(normalizedPhone)
      ) {
        return false;
      }

      if (cityFilter && (patient.city || "") !== cityFilter) {
        return false;
      }

      if (statusFilter && (currentCase?.status || "") !== statusFilter) {
        return false;
      }

      if (hospitalFilter && (currentCase?.hospital || "") !== hospitalFilter) {
        return false;
      }

      if (withoutCaseOnly && currentCase) {
        return false;
      }

      return true;
    });
  }, [patients, debouncedSearchName, debouncedSearchPhone, cityFilter, statusFilter, hospitalFilter, withoutCaseOnly]);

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
                قائمة عملية وواضحة لملفات المرضى، مع صورة المريض والتشخيص الحالي والمؤشرات
                المالية وآخر خدمة من نفس الشاشة.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowFilters((current) => !current)}
                className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black transition hover:border-[var(--accent)]/40 md:hidden"
              >
                فلترة
              </button>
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
                ابحث بالاسم أو الهاتف، وفلتر حسب المدينة أو المستشفى أو حالة الملف.
              </p>
            </div>
          </div>

          <div className={`mt-5 space-y-4 ${showFilters ? "block" : "hidden md:block"}`}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <input
                value={searchName}
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="بحث بالاسم"
                className={inputClassName}
              />
              <input
                value={searchPhone}
                onChange={(event) => setSearchPhone(event.target.value)}
                placeholder="بحث بالهاتف"
                className={inputClassName}
              />
              <select value={cityFilter} onChange={(event) => setCityFilter(event.target.value)} className={inputClassName}>
                <option value="">كل المدن</option>
                {filterOptions.cities.map((city) => (
                  <option key={city} value={city!}>
                    {city}
                  </option>
                ))}
              </select>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClassName}>
                <option value="">كل الحالات</option>
                {filterOptions.statuses.map((status) => (
                  <option key={status} value={status!}>
                    {status}
                  </option>
                ))}
              </select>
              <select value={hospitalFilter} onChange={(event) => setHospitalFilter(event.target.value)} className={inputClassName}>
                <option value="">كل المستشفيات</option>
                {filterOptions.hospitals.map((hospital) => (
                  <option key={hospital} value={hospital!}>
                    {hospital}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
              <input
                type="checkbox"
                checked={withoutCaseOnly}
                onChange={(event) => setWithoutCaseOnly(event.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-color)]"
              />
              ملفات بدون حالة علاجية
            </label>
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل ملفات المرضى..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6">
              {filteredPatients.length === 0 ? (
                <EmptyState title="لا توجد نتائج" description="لم يتم العثور على مرضى مطابقين للفلاتر الحالية." />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {filteredPatients.map((patient) => (
                    <PatientCard
                      key={patient.id}
                      patient={patient}
                      canViewInvoice={canViewInvoice}
                      canAddServices={canAddServices}
                    />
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

function PatientCard({
  patient,
  canViewInvoice,
  canAddServices,
}: {
  patient: PatientRecord;
  canViewInvoice: boolean;
  canAddServices: boolean;
}) {
  const currentCase = getCurrentCase(patient);
  const financial = getFinancialSummary(currentCase);
  const currentDiagnosis =
    currentCase?.disease?.name ||
    currentCase?.diagnosis ||
    currentCase?.caseType ||
    "بدون ملف علاجي";
  const latestService = currentCase?.services?.[0];

  return (
    <article className="rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-5 shadow-[var(--panel-shadow)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <PatientAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} size="lg" />
          <div className="space-y-2">
            <p className="text-sm font-bold text-[var(--accent-strong)]">ملف مريض</p>
            <h3 className="text-2xl font-black">{patient.fullName}</h3>
            <p className="text-sm text-[var(--muted)]">{patient.phone || "بدون هاتف"}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:max-w-[16rem] sm:justify-end">
          <Link
            href={`/patients/${patient.id}`}
            className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-slate-950 shadow-[0_16px_30px_var(--accent-ring)] transition hover:opacity-95"
          >
            فتح الملف
          </Link>
          {currentCase && canViewInvoice ? (
            <Link
              href={`/patients/${patient.id}?tab=report&invoice=1`}
              className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)]"
            >
              فاتورة
            </Link>
          ) : null}
          {currentCase && canAddServices ? (
            <Link
              href={`/patients/${patient.id}?tab=services`}
              className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)]"
            >
              إضافة خدمة
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <InfoBlock label="التشخيص الحالي" value={currentDiagnosis} />
        <InfoBlock label="المستشفى" value={currentCase?.hospital || "-"} />
        <InfoBlock label="إجمالي المصروف" value={formatCurrency(financial.spent)} />
        <InfoBlock label="المتبقي" value={formatCurrency(financial.remaining)} />
      </div>

      <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4">
        <p className="text-xs font-bold text-[var(--muted)]">آخر خدمة</p>
        <p className="mt-2 font-black">{latestService?.service?.name || "لا توجد خدمات مسجلة بعد"}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {latestService?.service?.category || currentCase?.caseType || "ملف علاجي عام"}
        </p>
      </div>
    </article>
  );
}

function PatientAvatar({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass = size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-10 w-10 text-sm" : "h-12 w-12 text-lg";
  const initial = name.trim().charAt(0).toUpperCase() || "م";

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${sizeClass} rounded-2xl object-cover ring-1 ring-white/10`}
      />
    );
  }

  return (
    <div className={`${sizeClass} grid place-items-center rounded-2xl bg-[linear-gradient(135deg,var(--accent),#0f172a)] font-black text-slate-950`}>
      {initial}
    </div>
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

const inputClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
