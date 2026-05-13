"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import DataTable from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

type FinanceSummaryPayload = {
  patients: {
    approved: number;
    spent: number;
    remaining: number;
    casesOverLimit: number;
    casesNearLimit: number;
    approvalCount: number;
    recentCases: Array<{
      id: number;
      patientId: number;
      patientName: string;
      caseType: string;
      approved: number;
      spent: number;
      remaining: number;
    }>;
    recentExpenses: Array<{
      id: number;
      caseId: number;
      patientId: number;
      patientName: string;
      category: string;
      description: string;
      quantity: number;
      total: number;
      source: string;
      createdAt: string;
    }>;
    distribution: Array<{ category: string; total: number }>;
    alerts: Array<{
      id: number;
      caseId: number;
      patientName: string;
      caseLabel: string;
      type: "danger" | "warning";
      message: string;
    }>;
  };
  prisoners: {
    approved: number;
    spent: number;
    remaining: number;
    count: number;
    recent: Array<{
      id: number;
      name: string;
      approved: number;
      spent: number;
      remaining: number;
    }>;
  } | null;
  general: {
    pharmacyDirectSpent: number;
    pharmacyDirectCount: number;
    externalTreatmentSpent: number;
    externalTreatmentCount: number;
    suppliesSpent: number;
    hasData: boolean;
  };
  recentTransactions: Array<{
    id: number;
    transactionType: string;
    amount: number;
    date: string;
    notes: string;
    entityType?: string | null;
    entityId?: number | null;
    section: "patients" | "pharmacy" | "services" | "general";
    caseId?: number | null;
    patientId?: number | null;
    patientName?: string | null;
    label?: string | null;
    account: { code: string; name: string };
    costCenter?: { code: string; name: string } | null;
  }>;
};

type FinanceSummaryResponse = {
  data?: FinanceSummaryPayload;
  meta?: {
    recentTransactions?: {
      page: number;
      take: number;
      total: number;
      totalPages: number;
      section: string;
    };
  };
  error?: string;
};

const sectionFilters = [
  { id: "all", label: "الكل" },
  { id: "patients", label: "المرضى" },
  { id: "pharmacy", label: "الصيدلية" },
  { id: "services", label: "الخدمات" },
  { id: "general", label: "عام" },
] as const;

export default function FinancePage() {
  const { user } = useCurrentUser();
  const [summary, setSummary] = useState<FinanceSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transactionFilter, setTransactionFilter] = useState<(typeof sectionFilters)[number]["id"]>("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionMeta, setTransactionMeta] = useState({ page: 1, take: 8, total: 0, totalPages: 1 });
  const summaryCacheRef = useRef(new Map<string, { data: FinanceSummaryPayload; meta: typeof transactionMeta }>());

  const canExport = !!user && canUserPerform(user, "finance", "export");

  const loadSummary = useCallback(async (section = transactionFilter, page = transactionPage, force = false) => {
    const cacheKey = `${section}:${page}:${transactionMeta.take}`;
    if (!force) {
      const cached = summaryCacheRef.current.get(cacheKey);
      if (cached) {
        setSummary(cached.data);
        setTransactionMeta(cached.meta);
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        transactionSection: section,
        transactionPage: String(page),
        transactionTake: String(transactionMeta.take),
      });

      const response = await fetch(`/api/finance/summary?${query.toString()}`, {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      const payload = (await response.json()) as FinanceSummaryResponse;
      if (!response.ok || !payload.data) throw new Error(payload.error || "تعذر تحميل لوحة المالية.");

      setSummary(payload.data);
      const nextMeta = {
        page: payload.meta?.recentTransactions?.page ?? 1,
        take: payload.meta?.recentTransactions?.take ?? 8,
        total: payload.meta?.recentTransactions?.total ?? 0,
        totalPages: payload.meta?.recentTransactions?.totalPages ?? 1,
      };
      setTransactionMeta(nextMeta);
      summaryCacheRef.current.set(cacheKey, { data: payload.data, meta: nextMeta });
    } catch (loadFailure) {
      setError(loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل لوحة المالية.");
    } finally {
      setLoading(false);
    }
  }, [transactionFilter, transactionMeta.take, transactionPage]);

  useEffect(() => {
    void loadSummary(transactionFilter, transactionPage);
  }, [loadSummary, transactionFilter, transactionPage]);

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-3">
        {/* COMPACT HEADER */}
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">المالية المترابطة</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">إدارة مالية شاملة وسريعة.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => void loadSummary(transactionFilter, transactionPage, true)}
              className="flex-1 lg:flex-none justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black transition hover:border-[var(--accent)]/40 active:scale-95"
            >
              تحديث
            </button>
            {canExport && (
              <Link
                href="/reports"
                className="flex-1 lg:flex-none flex items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 shadow-[0_4px_12px_var(--accent-ring)] transition hover:brightness-110 active:scale-95"
              >
                التقارير
              </Link>
            )}
          </div>
        </section>

        {loading ? <LoadingBlock label="جارٍ التحميل..." /> : null}
        {error ? <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">{error}</div> : null}

        {summary ? (
          <>
            {/* PATIENTS FINANCE ACCORDION */}
            <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm" open>
              <summary className="flex cursor-pointer items-center justify-between p-3.5 marker:hidden">
                <span className="text-xs font-black text-[var(--text-primary)]">ملخص مالية المرضى</span>
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </summary>
              <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
                <MetricCard title="الاعتمادات" value={formatCurrency(summary.patients.approved)} accent="sky" />
                <MetricCard title="المصروفات" value={formatCurrency(summary.patients.spent)} accent="rose" />
                <MetricCard title="المتبقي" value={formatCurrency(summary.patients.remaining)} accent="emerald" />
                <MetricCard title="تجاوز السقف" value={String(summary.patients.casesOverLimit)} />
                <MetricCard title="قاربت على الانتهاء" value={String(summary.patients.casesNearLimit)} />
                <MetricCard title="عدد الاعتمادات" value={String(summary.patients.approvalCount)} />
              </div>
            </details>

            {/* ALERTS & RECENT COMPACT */}
            <section className="grid gap-3 lg:grid-cols-2">
              <Card title="تنبيهات حرجة">
                {summary.patients.alerts.length === 0 ? (
                  <EmptyState title="لا توجد تنبيهات" description="كل شيء على ما يرام." />
                ) : (
                  <div className="grid gap-2">
                    {summary.patients.alerts.map((alert) => (
                      <Link key={`${alert.caseId}-${alert.type}`} href={`/patients/${alert.id}`} className={`flex items-center justify-between rounded-xl border p-2.5 ${alert.type === "danger" ? "border-rose-500/30 bg-rose-500/10" : "border-amber-400/30 bg-amber-400/10"}`}>
                        <div className="min-w-0">
                          <p className={`truncate text-xs font-black ${alert.type === "danger" ? "text-rose-400" : "text-amber-400"}`}>{alert.patientName}</p>
                          <p className="truncate text-[9px] opacity-80">{alert.message}</p>
                        </div>
                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 opacity-50 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="آخر المصروفات">
                {summary.patients.recentExpenses.length === 0 ? (
                   <EmptyState title="لا يوجد" description="" />
                ) : (
                  <div className="grid gap-2">
                    {summary.patients.recentExpenses.slice(0, 4).map((expense) => (
                      <MobileListCard
                        key={expense.id}
                        title={expense.patientName}
                        subtitle={expense.description}
                        meta={formatDate(expense.createdAt)}
                        statusBadge={<span className="text-[10px] font-black text-rose-400">{formatCurrency(expense.total)}</span>}
                        primaryAction={
                           <Link href={`/patients/${expense.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[9px] font-bold text-[var(--text-primary)]">عرض</Link>
                        }
                      />
                    ))}
                  </div>
                )}
              </Card>
            </section>

            {/* TRANSACTIONS FILTER */}
            <Card title="حركة الحسابات">
              <div className="mb-3 flex overflow-x-auto no-scrollbar gap-2 pb-1">
                {sectionFilters.map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => { setTransactionFilter(filter.id); setTransactionPage(1); }}
                    className={`shrink-0 rounded-[1rem] px-3.5 py-1.5 text-[10px] font-black transition-colors ${
                      transactionFilter === filter.id ? "bg-[var(--accent)] text-slate-950" : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {summary.recentTransactions.length === 0 ? (
                <EmptyState title="لا يوجد حركات مالية" description="" />
              ) : (
                <div className="grid gap-2">
                  {summary.recentTransactions.map((transaction) => {
                     const patientHref = transaction.patientId ? `/patients/${transaction.patientId}` : null;
                     const prisonerHref = transaction.section === "general" && transaction.entityType?.toLowerCase() === "prisoner" ? `/prisoners/${transaction.entityId}` : null;
                     const href = patientHref || prisonerHref;

                    return (
                      <MobileListCard
                        key={transaction.id}
                        title={transaction.label || transaction.notes || "حركة مالية"}
                        subtitle={`${transaction.patientName || "عام"} • ${transaction.account.name}`}
                        meta={formatDate(transaction.date)}
                        statusBadge={<span className="text-[10px] font-black text-sky-400">{formatCurrency(transaction.amount)}</span>}
                        primaryAction={
                          href ? <Link href={href} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[9px] font-bold">السجل</Link> : undefined
                        }
                      />
                    );
                  })}
                  
                  <div className="pt-2">
                    <PaginationControls
                      page={transactionMeta.page}
                      totalPages={transactionMeta.totalPages}
                      totalItems={transactionMeta.total}
                      rangeStart={transactionMeta.total === 0 ? 0 : (transactionMeta.page - 1) * transactionMeta.take + 1}
                      rangeEnd={Math.min(transactionMeta.page * transactionMeta.take, transactionMeta.total)}
                      onPageChange={setTransactionPage}
                      onNext={() => setTransactionPage((current) => Math.min(current + 1, transactionMeta.totalPages))}
                      onPrevious={() => setTransactionPage((current) => Math.max(current - 1, 1))}
                    />
                  </div>
                </div>
              )}
            </Card>
          </>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-3 shadow-sm">
      <h2 className="mb-3 text-xs font-black text-[var(--text-primary)]">{title}</h2>
      {children}
    </div>
  );
}

function MetricCard({ title, value, accent }: { title: string; value: string; accent?: "emerald" | "rose" | "sky" | "violet" }) {
  const colorMap: Record<string, string> = {
    emerald: "text-emerald-400",
    rose: "text-rose-400",
    sky: "text-sky-400",
    violet: "text-violet-400",
  };
  const colorClass = accent ? colorMap[accent] : "text-[var(--text-primary)]";
  
  return (
    <div className="rounded-xl bg-[var(--surface-2)] p-2">
      <p className="text-[8px] text-[var(--text-muted)] compact-clamp-1">{title}</p>
      <h3 className={`mt-0.5 text-xs font-black sm:text-sm ${colorClass}`}>{value}</h3>
    </div>
  );
}

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "فحوصات";
  if (normalized.includes("radio")) return "أشعة";
  if (normalized.includes("medic")) return "أدوية";
  if (normalized.includes("surg")) return "عمليات";
  if (normalized.includes("emer")) return "طوارئ";
  if (normalized.includes("compan")) return "مرافق";
  if (normalized.includes("admin")) return "إداري";
  if (normalized.includes("trans")) return "نقل";
  return "أخرى";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", { style: "currency", currency: "YER", maximumFractionDigits: 0 }).format(value || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ar-YE", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
