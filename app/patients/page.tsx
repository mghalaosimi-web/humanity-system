"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ContextMenu from "@/components/shared/context-menu";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import DataTable from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import { fetchPatientsList } from "@/lib/api-client";
import { normalizeArabicEncoding } from "@/lib/encoding";
import { TableSkeleton, DashboardSkeleton } from "@/components/shared/skeleton";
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
  const router = useRouter();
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

  const updateSearchName = (value: string) => {
    setSearchName(value);
    setPage(1);
  };

  const updateSearchPhone = (value: string) => {
    setSearchPhone(value);
    setPage(1);
  };

  const updateCityFilter = (value: string) => {
    setCityFilter(value);
    setPage(1);
  };

  const updateStatusFilter = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const updateHospitalFilter = (value: string) => {
    setHospitalFilter(value);
    setPage(1);
  };

  const updateWithoutCaseOnly = (value: boolean) => {
    setWithoutCaseOnly(value);
    setPage(1);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchName(searchName);
      setDebouncedSearchPhone(searchPhone);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchName, searchPhone]);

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

        if (!active) return;

        const nextPatients = Array.isArray(payload) ? payload : Array.isArray(payload.data) ? payload.data : [];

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
        if (!active) return;
        setPatients([]);
        setPagination({ page: 1, total: 0, totalPages: 1, limit: 12, count: 0 });
        setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل بيانات المرضى.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadPatients();
    return () => {
      active = false;
    };
  }, [cityFilter, debouncedSearchName, debouncedSearchPhone, hospitalFilter, page, statusFilter, withoutCaseOnly]);

  const canCreatePatient = !!user && canUserPerform(user, "patients", "create");
  const canViewInvoice = !!user && (canUserPerform(user, "finance", "read") || canUserPerform(user, "reports", "read"));
  const canAddServices =
    !!user &&
    (canUserPerform(user, "cases", "create") ||
      canUserPerform(user, "hospitalServices", "create") ||
      canUserPerform(user, "cases", "update"));

  const filterOptions = useMemo(() => {
    const cities = Array.from(new Set(patients.map((patient) => patient.city).filter(Boolean))).sort();
    const hospitals = Array.from(new Set(patients.map((patient) => getCurrentCase(patient)?.hospital).filter(Boolean))).sort();
    const statuses = Array.from(new Set(patients.map((patient) => getCurrentCase(patient)?.status).filter(Boolean))).sort();
    return { cities, hospitals, statuses };
  }, [patients]);

  const stats = useMemo(() => {
    const totalCases = patients.reduce((sum, patient) => sum + (patient.cases?.length ?? 0), 0);
    const activeFiles = patients.filter((patient) => (patient.cases?.length ?? 0) > 0).length;
    const totalRemaining = patients.reduce((sum, patient) => sum + getFinancialSummary(getCurrentCase(patient)).remaining, 0);
    return { totalPatients: pagination.total, totalCases, activeFiles, totalRemaining };
  }, [pagination.total, patients]);

  const tableColumns = useMemo(
    () => [
      { key: "patient", label: "المريض", align: "right" as const },
      { key: "diagnosis", label: "التشخيص", align: "right" as const },
      { key: "financials", label: "المالية", align: "right" as const },
      { key: "service", label: "آخر خدمة", align: "right" as const },
      { key: "actions", label: "الإجراءات", align: "right" as const },
    ],
    []
  );

  return (
    <ProtectedPage section="patients">
      <div className="page-shell space-y-3 overflow-x-hidden">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">المرضى والحالات</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">
              إدارة شاملة لملفات المرضى والعلاج مع تجربة مضغوطة مناسبة للجوال.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setShowFilters((current) => !current)}
              className="flex-1 justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black transition hover:border-[var(--accent)]/40 active:scale-95 lg:flex-none"
            >
              بحث متقدم
            </button>
            {canCreatePatient ? (
              <Link
                href="/patients/new"
                className="flex flex-1 items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 shadow-[0_4px_12px_var(--accent-ring)] transition hover:brightness-110 active:scale-95 lg:flex-none"
              >
                إضافة مريض
              </Link>
            ) : null}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2 xl:grid-cols-4">
          <StatCard title="إجمالي المرضى" value={String(stats.totalPatients)} />
          <StatCard title="ملفات نشطة" value={String(stats.activeFiles)} />
          <StatCard title="إجمالي الحالات" value={String(stats.totalCases)} />
          <StatCard title="الرصيد المتبقي" value={formatCurrency(stats.totalRemaining)} />
        </section>

        <div
          className={`overflow-hidden transition-all ${
            showFilters ? "mb-2 max-h-[500px] opacity-100" : "mb-0 max-h-0 opacity-0 md:mb-2 md:max-h-[500px] md:opacity-100"
          }`}
        >
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-3">
            <SmartFilterBar
              searchQuery={searchName}
              onSearchChange={updateSearchName}
              searchPlaceholder="الاسم، التشخيص..."
              filters={[
                {
                  key: "city",
                  label: "المدن",
                  value: cityFilter,
                  onChange: updateCityFilter,
                  options: filterOptions.cities.map((city) => ({ value: city!, label: city! })),
                },
                {
                  key: "status",
                  label: "الحالات",
                  value: statusFilter,
                  onChange: updateStatusFilter,
                  options: filterOptions.statuses.map((status) => ({ value: status!, label: status! })),
                },
                {
                  key: "hospital",
                  label: "المستشفيات",
                  value: hospitalFilter,
                  onChange: updateHospitalFilter,
                  options: filterOptions.hospitals.map((hospital) => ({ value: hospital!, label: hospital! })),
                },
              ]}
              actions={
                <div className="mt-2 flex flex-col gap-2 lg:mt-0 lg:flex-row lg:items-center">
                  <input
                    value={searchPhone}
                    onChange={(event) => updateSearchPhone(event.target.value)}
                    placeholder="رقم الهاتف"
                    className="field-control h-9 w-full rounded-xl px-3 text-xs lg:w-32"
                  />
                  <label className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2 text-[10px] font-bold">
                    <input
                      type="checkbox"
                      checked={withoutCaseOnly}
                      onChange={(event) => updateWithoutCaseOnly(event.target.checked)}
                      className="h-3.5 w-3.5"
                    />
                    بدون حالة
                  </label>
                </div>
              }
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4 animate-in fade-in duration-200">
            <DashboardSkeleton />
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">{error}</div>
        ) : null}

        {!loading && !error ? (
          <div className="space-y-3">
            {patients.length === 0 ? (
              <EmptyState title="لا توجد نتائج" description="غيّر خيارات البحث أو الفلاتر للعثور على النتائج المطلوبة." />
            ) : (
              <>
                <div className="hidden overflow-hidden rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] lg:block">
                  <DataTable columns={tableColumns}>
                    {patients.map((patient) => {
                      const currentCase = getCurrentCase(patient);
                      const financial = getFinancialSummary(currentCase);
                      const currentDiagnosis = normalizeArabicEncoding(
                        currentCase?.disease?.name ||
                        currentCase?.diagnosis ||
                        currentCase?.caseType ||
                        "بدون ملف"
                      );
                      const latestService = currentCase?.services?.[0];

                      return (
                        <tr
                          key={patient.id}
                          className="border-b border-[var(--border-color)]/70 transition-colors hover:bg-[var(--surface-2)]"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <PatientAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} size="sm" />
                              <div>
                                <h3 className="text-sm font-black text-white">{normalizeArabicEncoding(patient.fullName)}</h3>
                                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{patient.phone || "بدون هاتف"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm font-bold">{currentDiagnosis}</p>
                            {currentCase?.hospital ? (
                              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{normalizeArabicEncoding(currentCase.hospital)}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm font-bold text-[var(--accent-strong)]">{formatCurrency(financial.remaining)}</p>
                            <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">مصروف: {formatCurrency(financial.spent)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm font-bold">{normalizeArabicEncoding(latestService?.service?.name || "-")}</p>
                            <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                              {normalizeArabicEncoding(latestService?.service?.category || currentCase?.caseType || "-")}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <ContextMenu
                              align="left"
                              items={[
                                {
                                  label: "فتح الملف",
                                  onClick: () => router.push(`/patients/${patient.id}`),
                                  icon: (
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                  ),
                                },
                                ...(currentCase && canAddServices ? [{
                                  label: "إضافة خدمة",
                                  onClick: () => router.push(`/patients/${patient.id}?tab=services`),
                                  icon: (
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                                    </svg>
                                  ),
                                }] : []),
                                ...(currentCase && canViewInvoice ? [{
                                  label: "فاتورة مالية",
                                  onClick: () => router.push(`/patients/${patient.id}?tab=report&invoice=1`),
                                  icon: (
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                  ),
                                }] : []),
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </DataTable>
                </div>

                <div className="grid gap-2 lg:hidden">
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

            <div className="pt-2">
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
          </div>
        ) : null}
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
  const currentDiagnosis = normalizeArabicEncoding(
    currentCase?.disease?.name || currentCase?.diagnosis || currentCase?.caseType || "بدون ملف علاجي"
  );

  return (
    <MobileListCard
      leading={<PatientAvatar name={normalizeArabicEncoding(patient.fullName)} photoUrl={patient.photoUrl || null} size="sm" />}
      title={normalizeArabicEncoding(patient.fullName)}
      subtitle={currentDiagnosis}
      meta={patient.phone || "لا يوجد هاتف"}
      statusBadge={
        <span className="rounded-md border border-[var(--border-color)] bg-[var(--surface-3)] px-1.5 py-0.5 text-[8px] font-black uppercase text-[var(--text-muted)]">
          {normalizeArabicEncoding(currentCase?.status || "جديد")}
        </span>
      }
      primaryAction={
        <Link
          href={`/patients/${patient.id}`}
          className="rounded-[0.85rem] bg-[var(--accent)] px-2.5 py-1.5 text-[9px] font-black text-slate-950 shadow-[0_4px_12px_var(--accent-ring)] active:scale-95"
        >
          ملف كامل
        </Link>
      }
      details={
        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 rounded-xl bg-[var(--surface-2)] p-2">
              <p className="text-[8px] text-[var(--text-muted)]">المتبقي</p>
              <p className="text-[11px] font-black text-[var(--accent-strong)]">{formatCurrency(financial.remaining)}</p>
            </div>
            <div className="flex-1 rounded-xl bg-[var(--surface-2)] p-2">
              <p className="text-[8px] text-[var(--text-muted)]">المصروف</p>
              <p className="text-[11px] font-black text-rose-400">{formatCurrency(financial.spent)}</p>
            </div>
          </div>
          {currentCase?.hospital ? (
            <div className="rounded-xl bg-[var(--surface-2)] p-2">
              <p className="text-[8px] text-[var(--text-muted)]">المستشفى</p>
              <p className="text-[10px] font-black">{normalizeArabicEncoding(currentCase.hospital)}</p>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {currentCase && canViewInvoice ? (
              <Link
                href={`/patients/${patient.id}?tab=report&invoice=1`}
                className="flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1.5 text-center text-[10px] font-bold text-[var(--text-primary)] active:scale-95"
              >
                فاتورة مالية
              </Link>
            ) : null}
            {currentCase && canAddServices ? (
              <Link
                href={`/patients/${patient.id}?tab=services`}
                className="flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1.5 text-center text-[10px] font-bold text-[var(--text-primary)] active:scale-95"
              >
                إضافة خدمة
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
  const sizeClass = size === "lg" ? "h-14 w-14 text-xl" : size === "sm" ? "h-9 w-9 text-xs" : "h-10 w-10 text-sm";
  const initial = name.trim().charAt(0).toUpperCase() || "م";

  if (photoUrl) {
    const imageSize = size === "lg" ? 56 : size === "sm" ? 36 : 40;

    return (
      <Image
        src={photoUrl}
        alt={name}
        width={imageSize}
        height={imageSize}
        className={`${sizeClass} rounded-2xl object-cover ring-1 ring-white/10`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} grid shrink-0 place-items-center rounded-[1rem] bg-[linear-gradient(135deg,var(--accent),#0f172a)] font-black text-slate-950`}
    >
      {initial}
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-3">
      <p className="compact-clamp-1 text-[9px] text-[var(--text-muted)]">{title}</p>
      <h2 className="mt-1 text-sm font-black text-[var(--text-primary)] sm:text-base">{value}</h2>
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

  return { approved: finalApproved, spent: finalSpent, remaining: finalApproved - finalSpent };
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
