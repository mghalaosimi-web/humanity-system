"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import DataTable from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import { fetchPatientsList } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type {
  PatientCaseApprovalRecord,
  PatientCaseExpenseRecord,
  PatientCaseRecord,
  PatientRecord,
} from "@/types/patient";

type PatientsListPayload =
  | PatientRecord[]
  | {
      data?: PatientRecord[];
      meta?: {
        page?: number;
        total?: number;
        totalPages?: number;
        limit?: number;
        count?: number;
      };
    };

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
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
    limit: 12,
    count: 0,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchName(searchName);
      setDebouncedSearchPhone(searchPhone);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchName, searchPhone]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchName, debouncedSearchPhone, cityFilter, statusFilter, hospitalFilter, withoutCaseOnly]);

  useEffect(() => {
    let active = true;

    const loadPatients = async () => {
      setLoading(true);
      setError("");

      try {
        const payload = (await fetchPatientsList({
          q: debouncedSearchName.trim() || undefined,
          phone: debouncedSearchPhone.trim() || undefined,
          city: cityFilter || undefined,
          status: statusFilter || undefined,
          hospital: hospitalFilter || undefined,
          withoutCaseOnly: withoutCaseOnly ? "true" : undefined,
          page,
          take: 12,
        })) as PatientsListPayload;

        if (!active) {
          return;
        }

        const nextPatients = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.data)
            ? payload.data
            : [];

        setPatients(nextPatients);
        if (Array.isArray(payload)) {
          setPagination({
            page,
            total: nextPatients.length,
            totalPages: 1,
            limit: nextPatients.length || 12,
            count: nextPatients.length,
          });
        } else {
          setPagination({
            page: payload.meta?.page ?? page,
            total: payload.meta?.total ?? nextPatients.length,
            totalPages: payload.meta?.totalPages ?? 1,
            limit: payload.meta?.limit ?? 12,
            count: payload.meta?.count ?? nextPatients.length,
          });
        }
      } catch (fetchError) {
        if (!active) {
          return;
        }
        setPatients([]);
        setPagination({
          page: 1,
          total: 0,
          totalPages: 1,
          limit: 12,
          count: 0,
        });
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "طھط¹ط°ط± طھط­ظ…ظٹظ„ ط§ظ„ظ…ط±ط¶ظ‰ ط¨ط³ط¨ط¨ ط¶ط؛ط· ط§ظ„ط§طھطµط§ظ„ ط¨ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ. ظٹط±ط¬ظ‰ ط§ظ„ظ…ط­ط§ظˆظ„ط© ط¨ط¹ط¯ ظ„ط­ط¸ط§طھ.",
        );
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
  }, [cityFilter, debouncedSearchName, debouncedSearchPhone, hospitalFilter, page, statusFilter, withoutCaseOnly]);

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

  const stats = useMemo(() => {
    const totalCases = patients.reduce((sum, patient) => sum + (patient.cases?.length ?? 0), 0);
    const activeFiles = patients.filter((patient) => (patient.cases?.length ?? 0) > 0).length;
    const totalRemaining = patients.reduce((sum, patient) => {
      const currentCase = getCurrentCase(patient);
      return sum + getFinancialSummary(currentCase).remaining;
    }, 0);

    return {
      totalPatients: pagination.total,
      totalCases,
      activeFiles,
      totalRemaining,
    };
  }, [pagination.total, patients]);

  return (
    <ProtectedPage section="patients">
      <div className="page-shell space-y-5">
        <section className="hero-panel p-4 lg:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-4xl">
              <p className="text-sm font-bold text-[var(--accent-strong)]">مركز العمل الطبي</p>
              <h1 className="mt-3 text-2xl font-black md:text-4xl">المرضى والحالات الطبية</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)] compact-clamp-2">
                إدارة المرضى والحالات الطبية
                بحث ومتابعة الحالات والخدمات المرتبطة بها
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowFilters((current) => !current)}
                className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-black transition hover:border-[var(--accent)]/40 md:hidden"
              >
                فلترة
              </button>
              {canCreatePatient ? (
                <Link
                  href="/patients/new"
                  className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-slate-950 shadow-[0_18px_40px_var(--accent-ring)] transition hover:opacity-95"
                >
                  إضافة مريض
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="إجمالي المرضى" value={String(stats.totalPatients)} />
          <StatCard title="ملفات علاجية نشطة" value={String(stats.activeFiles)} />
          <StatCard title="إجمالي الحالات" value={String(stats.totalCases)} />
          <StatCard title="متبقٍ قابل للصرف" value={formatCurrency(stats.totalRemaining)} />
        </section>

        <section className="glass-panel p-4 sm:p-5 lg:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-lg font-black sm:text-2xl">البحث والمتابعة</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                ابحث بالاسم أو الهاتف أو رقم الملف، وفلتر حسب المدينة أو المستشفى أو حالة الملف.
              </p>
            </div>
          </div>

          <div className={`mt-5 ${showFilters ? "block" : "hidden md:block"}`}>
            <SmartFilterBar
              searchQuery={searchName}
              onSearchChange={setSearchName}
              searchPlaceholder="بحث بالاسم أو التشخيص أو رقم الملف"
              filters={[
                {
                  key: "city",
                  label: "كل المدن",
                  value: cityFilter,
                  onChange: setCityFilter,
                  options: filterOptions.cities.map((city) => ({ value: city!, label: city! })),
                },
                {
                  key: "status",
                  label: "كل الحالات",
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: filterOptions.statuses.map((status) => ({ value: status!, label: status! })),
                },
                {
                  key: "hospital",
                  label: "كل المستشفيات",
                  value: hospitalFilter,
                  onChange: setHospitalFilter,
                  options: filterOptions.hospitals.map((hospital) => ({ value: hospital!, label: hospital! })),
                },
              ]}
              actions={
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <input
                    value={searchPhone}
                    onChange={(event) => setSearchPhone(event.target.value)}
                    placeholder="بحث بالهاتف"
                    className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 lg:w-auto"
                  />
                  <label className="flex items-center gap-2 whitespace-nowrap rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={withoutCaseOnly}
                      onChange={(event) => setWithoutCaseOnly(event.target.checked)}
                      className="h-4 w-4 rounded border-[var(--border-color)]"
                    />
                    بدون حالة علاجية
                  </label>
                </div>
              }
            />
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل ملفات المرضى..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6 space-y-5">
              {patients.length === 0 ? (
                <EmptyState title="لا توجد نتائج" description="لم يتم العثور على مرضى مطابقين للفلاتر الحالية." />
              ) : (
                <>
                  <div className="hidden lg:block">
                    <DataTable
                      columns={[
                        { key: "patient", label: "المريض", align: "right" },
                        { key: "diagnosis", label: "التشخيص / الحالة", align: "right" },
                        { key: "financials", label: "المالية", align: "right" },
                        { key: "service", label: "آخر خدمة", align: "right" },
                        { key: "actions", label: "الإجراءات", align: "right" },
                      ]}
                    >
                      {patients.map((patient) => {
                        const currentCase = getCurrentCase(patient);
                        const financial = getFinancialSummary(currentCase);
                        const currentDiagnosis =
                          currentCase?.disease?.name ||
                          currentCase?.diagnosis ||
                          currentCase?.caseType ||
                          "بدون ملف علاجي";
                        const latestService = currentCase?.services?.[0];

                        return (
                          <tr key={patient.id} className="border-b border-[var(--border-color)]/70 align-top last:border-b-0 hover:bg-white/5 transition-colors">
                            <td className="px-4 py-4">
                              <div className="flex items-start gap-3">
                                <PatientAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} size="sm" />
                                <div>
                                  <h3 className="font-black text-white">{patient.fullName}</h3>
                                  <p className="mt-1 text-xs text-[var(--muted)]">{patient.phone || "بدون هاتف"}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--text-primary)]">{currentDiagnosis}</p>
                              {currentCase?.hospital && (
                                <p className="mt-1 text-xs text-[var(--muted)]">المستشفى: {currentCase.hospital}</p>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--accent-strong)]">{formatCurrency(financial.remaining)}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">مصروف: {formatCurrency(financial.spent)}</p>
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--text-primary)]">{latestService?.service?.name || "لا توجد خدمات"}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">
                                {latestService?.service?.category || currentCase?.caseType || "ملف علاجي عام"}
                              </p>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <Link
                                  href={`/patients/${patient.id}`}
                                  className="rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-black text-slate-950 transition hover:opacity-95"
                                >
                                  فتح الملف
                                </Link>
                                {currentCase && canViewInvoice ? (
                                  <Link
                                    href={`/patients/${patient.id}?tab=report&invoice=1`}
                                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]"
                                  >
                                    فاتورة
                                  </Link>
                                ) : null}
                                {currentCase && canAddServices ? (
                                  <Link
                                    href={`/patients/${patient.id}?tab=services`}
                                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]"
                                  >
                                    إضافة خدمة
                                  </Link>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </DataTable>
                  </div>
                  <div className="grid gap-4 lg:hidden">
                    {patients.map((patient) => (
                      <PatientCard
                        key={patient.id}
                        patient={patient}
                        canViewInvoice={canViewInvoice}
                        canAddServices={canAddServices}
                      />
                    ))}
                  </div>
                </>
              )}

              <PaginationControls
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                rangeStart={pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
                rangeEnd={Math.min(pagination.page * pagination.limit, pagination.total)}
                onPageChange={setPage}
                onNext={() => setPage((current) => Math.min(current + 1, pagination.totalPages))}
                onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
              />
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
    "ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½";
  const latestService = currentCase?.services?.[0];
  const openedAt = currentCase?.createdAt
    ? new Date(currentCase.createdAt).toLocaleDateString("ar-YE", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : `PID-${patient.id}`;

  return (
    <MobileListCard
      summary={
        <div className="flex items-start gap-3">
          <PatientAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-base font-black">{patient.fullName}</p>
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]">{currentDiagnosis}</p>
          </div>
        </div>
      }
      meta={
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-3)] px-2.5 py-1">
            {currentCase?.status || currentCase?.caseType || "ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½"}
          </span>
          <span>{openedAt}</span>
        </div>
      }
      actions={
        <Link
          href={`/patients/${patient.id}`}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-black text-slate-950 shadow-[0_14px_24px_var(--accent-ring)] transition hover:opacity-95"
        >
          ï؟½ï؟½ï؟½
        </Link>
      }
      details={
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoBlock label="ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½" value={patient.phone || "-"} />
            <InfoBlock label="ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½" value={currentCase?.hospital || "-"} />
            <InfoBlock label="ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½" value={formatCurrency(financial.spent)} />
            <InfoBlock label="ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½" value={formatCurrency(financial.remaining)} />
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-4">
            <p className="text-xs font-bold text-[var(--muted)]">ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½</p>
            <p className="mt-2 text-sm font-black">
              {latestService?.service?.name || "ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½"}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {latestService?.service?.category || currentCase?.caseType || "ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {currentCase && canViewInvoice ? (
              <Link
                href={`/patients/${patient.id}?tab=report&invoice=1`}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-3)]"
              >
                ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½
              </Link>
            ) : null}
            {currentCase && canAddServices ? (
              <Link
                href={`/patients/${patient.id}?tab=services`}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-3)]"
              >
                ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½
              </Link>
            ) : null}
          </div>
        </div>
      }
    />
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
    <div className="glass-panel p-3.5 sm:p-4">
      <p className="text-[11px] text-[var(--muted)] compact-clamp-2">{title}</p>
      <h2 className="mt-2 text-base font-black sm:text-2xl">{value}</h2>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-3">
      <p className="text-[11px] font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-1 compact-clamp-2 text-sm font-black leading-6">{value}</p>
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

