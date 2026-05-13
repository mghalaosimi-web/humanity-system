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
              <p className="text-sm font-bold text-[var(--accent-strong)]">ظ…ط±ظƒط² ط§ظ„ط¹ظ…ظ„ ط§ظ„ط·ط¨ظٹ</p>
              <h1 className="mt-3 text-2xl font-black md:text-4xl">المرضى والحالات الطبية</h1>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)] compact-clamp-2">
                ظ‚ط§ط¦ظ…ط© ط£ظˆط¶ط­ ظˆط£ط®ظپ ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰طŒ ظ…ط¹ ط±ط¨ط· ط§ظ„ط¨ط­ط« ظˆط§ظ„ظپظ„طھط±ط© ظˆط§ظ„طµظپط­ط§طھ ط¨ط¨ظٹط§ظ†ط§طھ ط§ظ„ط®ط§ط¯ظ… ظ…ط¨ط§ط´ط±ط© ط¨ط¯ظ„
                طھط­ظ…ظٹظ„ ظƒظ„ ط§ظ„ط³ط¬ظ„ط§طھ ط¯ظپط¹ط© ظˆط§ط­ط¯ط©.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowFilters((current) => !current)}
                className="inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-black transition hover:border-[var(--accent)]/40 md:hidden"
              >
                ظپظ„طھط±ط©
              </button>
              {canCreatePatient ? (
                <Link
                  href="/patients/new"
                  className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-slate-950 shadow-[0_18px_40px_var(--accent-ring)] transition hover:opacity-95"
                >
                  ط¥ط¶ط§ظپط© ظ…ط±ظٹط¶
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…ط±ط¶ظ‰" value={String(stats.totalPatients)} />
          <StatCard title="ظ…ظ„ظپط§طھ ط¹ظ„ط§ط¬ظٹط© ظ†ط´ط·ط©" value={String(stats.activeFiles)} />
          <StatCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط­ط§ظ„ط§طھ" value={String(stats.totalCases)} />
          <StatCard title="ظ…طھط¨ظ‚ظچ ظ‚ط§ط¨ظ„ ظ„ظ„طµط±ظپ" value={formatCurrency(stats.totalRemaining)} />
        </section>

        <section className="glass-panel p-4 sm:p-5 lg:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-lg font-black sm:text-2xl">البحث والمتابعة</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                ط§ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„ظ‡ط§طھظپ ط£ظˆ ط±ظ‚ظ… ط§ظ„ظ…ظ„ظپطŒ ظˆظپظ„طھط± ط­ط³ط¨ ط§ظ„ظ…ط¯ظٹظ†ط© ط£ظˆ ط§ظ„ظ…ط³طھط´ظپظ‰ ط£ظˆ ط­ط§ظ„ط© ط§ظ„ظ…ظ„ظپ.
              </p>
            </div>
          </div>

          <div className={`mt-5 ${showFilters ? "block" : "hidden md:block"}`}>
            <SmartFilterBar
              searchQuery={searchName}
              onSearchChange={setSearchName}
              searchPlaceholder="ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„طھط´ط®ظٹطµ ط£ظˆ ط±ظ‚ظ… ط§ظ„ظ…ظ„ظپ"
              filters={[
                {
                  key: "city",
                  label: "ظƒظ„ ط§ظ„ظ…ط¯ظ†",
                  value: cityFilter,
                  onChange: setCityFilter,
                  options: filterOptions.cities.map((city) => ({ value: city!, label: city! })),
                },
                {
                  key: "status",
                  label: "ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ",
                  value: statusFilter,
                  onChange: setStatusFilter,
                  options: filterOptions.statuses.map((status) => ({ value: status!, label: status! })),
                },
                {
                  key: "hospital",
                  label: "ظƒظ„ ط§ظ„ظ…ط³طھط´ظپظٹط§طھ",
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
                    placeholder="ط¨ط­ط« ط¨ط§ظ„ظ‡ط§طھظپ"
                    className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 lg:w-auto"
                  />
                  <label className="flex items-center gap-2 whitespace-nowrap rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={withoutCaseOnly}
                      onChange={(event) => setWithoutCaseOnly(event.target.checked)}
                      className="h-4 w-4 rounded border-[var(--border-color)]"
                    />
                    ط¨ط¯ظˆظ† ط­ط§ظ„ط© ط¹ظ„ط§ط¬ظٹط©
                  </label>
                </div>
              }
            />
          </div>

          {loading ? <LoadingBlock label="ط¬ط§ط±ظٹ طھط­ظ…ظٹظ„ ظ…ظ„ظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6 space-y-5">
              {patients.length === 0 ? (
                <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ظ†طھط§ط¦ط¬" description="ظ„ظ… ظٹطھظ… ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ظ…ط±ط¶ظ‰ ظ…ط·ط§ط¨ظ‚ظٹظ† ظ„ظ„ظپظ„ط§طھط± ط§ظ„ط­ط§ظ„ظٹط©." />
              ) : (
                <>
                  <div className="hidden lg:block">
                    <DataTable
                      columns={[
                        { key: "patient", label: "ط§ظ„ظ…ط±ظٹط¶", align: "right" },
                        { key: "diagnosis", label: "ط§ظ„طھط´ط®ظٹطµ / ط§ظ„ط­ط§ظ„ط©", align: "right" },
                        { key: "financials", label: "ط§ظ„ظ…ط§ظ„ظٹط©", align: "right" },
                        { key: "service", label: "ط¢ط®ط± ط®ط¯ظ…ط©", align: "right" },
                        { key: "actions", label: "ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ", align: "right" },
                      ]}
                    >
                      {patients.map((patient) => {
                        const currentCase = getCurrentCase(patient);
                        const financial = getFinancialSummary(currentCase);
                        const currentDiagnosis =
                          currentCase?.disease?.name ||
                          currentCase?.diagnosis ||
                          currentCase?.caseType ||
                          "ط¨ط¯ظˆظ† ظ…ظ„ظپ ط¹ظ„ط§ط¬ظٹ";
                        const latestService = currentCase?.services?.[0];

                        return (
                          <tr key={patient.id} className="border-b border-[var(--border-color)]/70 align-top last:border-b-0 hover:bg-white/5 transition-colors">
                            <td className="px-4 py-4">
                              <div className="flex items-start gap-3">
                                <PatientAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} size="sm" />
                                <div>
                                  <h3 className="font-black text-white">{patient.fullName}</h3>
                                  <p className="mt-1 text-xs text-[var(--muted)]">{patient.phone || "ط¨ط¯ظˆظ† ظ‡ط§طھظپ"}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--text-primary)]">{currentDiagnosis}</p>
                              {currentCase?.hospital && (
                                <p className="mt-1 text-xs text-[var(--muted)]">ظ…ط³طھط´ظپظ‰: {currentCase.hospital}</p>
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--accent-strong)]">{formatCurrency(financial.remaining)}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">ظ…طµط±ظˆظپ: {formatCurrency(financial.spent)}</p>
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-bold text-[var(--text-primary)]">{latestService?.service?.name || "ظ„ط§ طھظˆط¬ط¯ ط®ط¯ظ…ط§طھ"}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">
                                {latestService?.service?.category || currentCase?.caseType || "ظ…ظ„ظپ ط¹ظ„ط§ط¬ظٹ ط¹ط§ظ…"}
                              </p>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <Link
                                  href={`/patients/${patient.id}`}
                                  className="rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-black text-slate-950 transition hover:opacity-95"
                                >
                                  ظپطھط­ ط§ظ„ظ…ظ„ظپ
                                </Link>
                                {currentCase && canViewInvoice ? (
                                  <Link
                                    href={`/patients/${patient.id}?tab=report&invoice=1`}
                                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]"
                                  >
                                    ظپط§طھظˆط±ط©
                                  </Link>
                                ) : null}
                                {currentCase && canAddServices ? (
                                  <Link
                                    href={`/patients/${patient.id}?tab=services`}
                                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]"
                                  >
                                    ط¥ط¶ط§ظپط© ط®ط¯ظ…ط©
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
    "بدون ملف علاجي";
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
            {currentCase?.status || currentCase?.caseType || "ملف عام"}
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
          فتح
        </Link>
      }
      details={
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoBlock label="الهاتف" value={patient.phone || "-"} />
            <InfoBlock label="المستشفى" value={currentCase?.hospital || "-"} />
            <InfoBlock label="إجمالي المصروف" value={formatCurrency(financial.spent)} />
            <InfoBlock label="المتبقي" value={formatCurrency(financial.remaining)} />
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-4">
            <p className="text-xs font-bold text-[var(--muted)]">آخر خدمة</p>
            <p className="mt-2 text-sm font-black">
              {latestService?.service?.name || "لا توجد خدمات مسجلة بعد"}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {latestService?.service?.category || currentCase?.caseType || "ملف علاجي عام"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {currentCase && canViewInvoice ? (
              <Link
                href={`/patients/${patient.id}?tab=report&invoice=1`}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-3)]"
              >
                فاتورة
              </Link>
            ) : null}
            {currentCase && canAddServices ? (
              <Link
                href={`/patients/${patient.id}?tab=services`}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-3)]"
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
  const sizeClass = size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-10 w-10 text-sm" : "h-12 w-12 text-lg";
  const initial = name.trim().charAt(0).toUpperCase() || "ظ…";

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

