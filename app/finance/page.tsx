"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import MobileListCard from "@/components/shared/mobile-list-card";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import FinancialVoucher from "@/components/invoices/financial-voucher";
import { usePrintSettings } from "@/hooks/use-print-settings";
import { downloadExcelWorkbook, formatExportDate } from "@/lib/export";
import ExportActions from "@/components/shared/export-actions";
import { useToast } from "@/components/feedback/toast-provider";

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

const TEXT = {
  title: "المالية",
  subtitle: "متابعة الإيرادات والمصروفات والحركات المالية بشكل مضغوط وواضح.",
  refresh: "تحديث",
  reports: "التقارير",
  loading: "جاري تحميل البيانات...",
  loadError: "تعذر تحميل لوحة المالية.",
  total: "الإجمالي",
  income: "الإيرادات",
  expenses: "المصروفات",
  balance: "الرصيد",
  patientsFinance: "مالية المرضى",
  criticalAlerts: "تنبيهات مالية",
  recentExpenses: "آخر المصروفات",
  transactions: "الحركات المالية",
  noAlerts: "لا توجد تنبيهات",
  noAlertsDescription: "الوضع المالي مستقر حاليًا.",
  noTransactions: "لا توجد حركات مالية",
  open: "فتح",
  record: "السجل",
  general: "عام",
} as const;

const sectionFilters = [
  { id: "all", label: "الكل" },
  { id: "patients", label: "المرضى" },
  { id: "pharmacy", label: "الصيدلية" },
  { id: "services", label: "الخدمات" },
  { id: "general", label: "عام" },
] as const;

export default function FinancePage() {
  const { user } = useCurrentUser();
  const toast = useToast();
  
  // Print & Voucher state
  const [selectedVoucher, setSelectedVoucher] = useState<any | null>(null);
  const { settings: printSettings } = usePrintSettings();
  
  // Tabs management
  const [activeTab, setActiveTab] = useState<"dashboard" | "coa">("dashboard");

  // Dashboard state
  const [summary, setSummary] = useState<FinanceSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transactionFilter, setTransactionFilter] = useState<(typeof sectionFilters)[number]["id"]>("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionMeta, setTransactionMeta] = useState({ page: 1, take: 8, total: 0, totalPages: 1 });
  const summaryCacheRef = useRef(new Map<string, { data: FinanceSummaryPayload; meta: typeof transactionMeta }>());

  // Chart of Accounts state
  const [accounts, setAccounts] = useState<any[]>([]);
  const [coaLoading, setCoaLoading] = useState(false);
  const [coaError, setCoaError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedAccounts, setExpandedAccounts] = useState<Record<number, boolean>>({});

  const canExport = !!user && canUserPerform(user, "finance", "export");

  const handleExportExcel = async () => {
    if (!summary || summary.recentTransactions.length === 0) {
      toast.error("تصدير فارغ", "لا توجد حركات مالية للتصدير.");
      return;
    }

    const rows = summary.recentTransactions.map((t: any) => ({
      "رقم المرجع": t.id,
      "تاريخ الحركة": t.date ? formatExportDate(t.date) : "",
      "المبلغ": t.amount,
      "نوع السند": t.transactionType === "debit" || t.transactionType === "revenue" ? "سند قبض" : "سند صرف",
      "القسم المالي": t.section === "patients" ? "المرضى" : t.section === "pharmacy" ? "الصيدلية" : t.section === "services" ? "الخدمات الطبية" : "عام",
      "اسم الحساب": t.account?.name || "",
      "رمز الحساب": t.account?.code || "",
      "مركز التكلفة": t.costCenter?.name || "المركز العام",
      "البيان والتفاصيل": t.notes || t.label || "",
      "اسم المريض/الكيان": t.patientName || "عام",
    }));

    await downloadExcelWorkbook(`financial-transactions-${transactionFilter}.xlsx`, [
      { name: "Transactions", rows }
    ]);
    toast.success("تم التصدير", "تم تصدير سجلات الحركة المالية بنجاح.");
  };

  const loadSummary = useCallback(
    async (section = transactionFilter, page = transactionPage, force = false) => {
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
        if (!response.ok || !payload.data) throw new Error(payload.error || TEXT.loadError);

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
        setError(loadFailure instanceof Error ? loadFailure.message : TEXT.loadError);
      } finally {
        setLoading(false);
      }
    },
    [transactionFilter, transactionMeta.take, transactionPage],
  );

  const loadAccounts = useCallback(async () => {
    setCoaLoading(true);
    setCoaError("");
    try {
      const response = await fetch("/api/accounts", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "تعذر تحميل شجرة الحسابات.");
      setAccounts(payload.data || []);

      // Auto-expand root accounts on initial load
      const initialExpanded: Record<number, boolean> = {};
      (payload.data || []).forEach((acc: any) => {
        if (acc.level === 1) {
          initialExpanded[acc.id] = true;
        }
      });
      setExpandedAccounts(initialExpanded);
    } catch (err) {
      setCoaError(err instanceof Error ? err.message : "حدث خطأ أثناء تحميل الحسابات.");
    } finally {
      setCoaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "dashboard") {
      void loadSummary(transactionFilter, transactionPage);
    } else {
      void loadAccounts();
    }
  }, [loadSummary, transactionFilter, transactionPage, activeTab, loadAccounts]);

  const totalIncome = summary ? summary.patients.approved + (summary.prisoners?.approved ?? 0) : 0;
  const totalExpenses = summary
    ? summary.patients.spent + (summary.prisoners?.spent ?? 0) + summary.general.pharmacyDirectSpent + summary.general.externalTreatmentSpent + summary.general.suppliesSpent
    : 0;
  const totalBalance = summary ? totalIncome - totalExpenses : 0;

  // Chart of Accounts Hierarchy Builders
  const roots = accounts.filter((acc: any) => acc.level === 1);
  const childrenByParent = accounts.reduce((acc: Record<number, any[]>, current: any) => {
    if (current.parentId) {
      if (!acc[current.parentId]) {
        acc[current.parentId] = [];
      }
      acc[current.parentId].push(current);
    }
    return acc;
  }, {} as Record<number, any[]>);

  const toggleExpand = (id: number) => {
    setExpandedAccounts(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const getFilteredRoots = () => {
    if (!searchQuery) return roots;
    const query = searchQuery.trim().toLowerCase();

    const matchingAccounts = accounts.filter((acc: any) => 
      acc.name.toLowerCase().includes(query) || 
      acc.code.toLowerCase().includes(query)
    );

    const visibleAccountIds = new Set<number>();
    matchingAccounts.forEach((acc: any) => {
      visibleAccountIds.add(acc.id);
      if (acc.parentId) {
        visibleAccountIds.add(acc.parentId);
        const parent = accounts.find((a: any) => a.id === acc.parentId);
        if (parent?.parentId) {
          visibleAccountIds.add(parent.parentId);
        }
      }
    });

    return roots.filter((root: any) => visibleAccountIds.has(root.id));
  };

  const filteredRoots = getFilteredRoots();

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-4">
        {/* Header Section */}
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">{TEXT.title}</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-2">{TEXT.subtitle}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => {
                if (activeTab === "dashboard") {
                  void loadSummary(transactionFilter, transactionPage, true);
                } else {
                  void loadAccounts();
                }
              }}
              className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-black transition hover:border-[var(--accent)]/40 active:scale-[0.985]"
            >
              {TEXT.refresh}
            </button>
            {canExport ? (
              <Link
                href="/reports"
                className="flex items-center justify-center rounded-[1rem] bg-[var(--accent)] px-4 py-2.5 text-xs font-black text-slate-950 shadow-[0_8px_20px_var(--accent-ring)] transition hover:brightness-110 active:scale-[0.985]"
              >
                {TEXT.reports}
              </Link>
            ) : null}
          </div>
        </section>

        {/* Premium Tab Toggler */}
        <div className="flex gap-1 border-b border-[var(--border-color)] pb-px">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`px-5 py-3 text-xs font-black transition relative ${
              activeTab === "dashboard"
                ? "text-[var(--accent)]"
                : "text-[var(--text-soft)] hover:text-white"
            }`}
          >
            لوحة التحكم المالية
            {activeTab === "dashboard" && (
              <span className="absolute bottom-0 right-0 left-0 h-[2px] bg-[var(--accent)] rounded-full" />
            )}
          </button>
          <button
            onClick={() => {
              setActiveTab("coa");
            }}
            className={`px-5 py-3 text-xs font-black transition relative ${
              activeTab === "coa"
                ? "text-[var(--accent)]"
                : "text-[var(--text-soft)] hover:text-white"
            }`}
          >
            شجرة الحسابات (COA)
            {activeTab === "coa" && (
              <span className="absolute bottom-0 right-0 left-0 h-[2px] bg-[var(--accent)] rounded-full" />
            )}
          </button>
        </div>

        {/* Tab Contents */}
        {activeTab === "dashboard" ? (
          <>
            {loading ? <LoadingBlock label={TEXT.loading} /> : null}
            {error ? <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">{error}</div> : null}

            {summary ? (
              <>
                <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <SummaryCard title={TEXT.total} value={formatCurrency(totalIncome)} accent="violet" />
                  <SummaryCard title={TEXT.income} value={formatCurrency(totalIncome)} accent="sky" />
                  <SummaryCard title={TEXT.expenses} value={formatCurrency(totalExpenses)} accent="rose" />
                  <SummaryCard title={TEXT.balance} value={formatCurrency(totalBalance)} accent={totalBalance >= 0 ? "emerald" : "rose"} />
                </section>

                <section className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-black">{TEXT.patientsFinance}</h2>
                    <span className="rounded-full bg-[var(--surface-3)] px-3 py-1 text-[10px] font-black text-[var(--text-soft)]">
                      {summary.patients.approvalCount}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
                    <MiniMetric label="الاعتمادات" value={formatCurrency(summary.patients.approved)} />
                    <MiniMetric label="المصروفات" value={formatCurrency(summary.patients.spent)} />
                    <MiniMetric label="المتبقي" value={formatCurrency(summary.patients.remaining)} />
                    <MiniMetric label="تجاوز السقف" value={String(summary.patients.casesOverLimit)} />
                    <MiniMetric label="قريبة من الحد" value={String(summary.patients.casesNearLimit)} />
                    <MiniMetric label="صرف مباشر" value={formatCurrency(summary.general.pharmacyDirectSpent)} />
                  </div>
                </section>

                <section className="grid gap-3 lg:grid-cols-2">
                  <PanelCard title={TEXT.criticalAlerts}>
                    {summary.patients.alerts.length === 0 ? (
                      <EmptyState title={TEXT.noAlerts} description={TEXT.noAlertsDescription} />
                    ) : (
                      <div className="grid gap-2">
                        {summary.patients.alerts.map((alert) => (
                          <Link
                            key={`${alert.caseId}-${alert.type}`}
                            href={`/patients/${alert.id}`}
                            className={`flex items-center justify-between rounded-[1rem] border p-3 transition hover:scale-[1.005] ${alert.type === "danger" ? "border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15" : "border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/15"}`}
                          >
                            <div className="min-w-0">
                              <p className={`truncate text-xs font-black ${alert.type === "danger" ? "text-rose-300" : "text-amber-300"}`}>{alert.patientName}</p>
                              <p className="compact-clamp-2 mt-1 text-[11px] text-[var(--text-soft)]">{alert.message}</p>
                            </div>
                            <span className="text-sm text-[var(--text-muted)]">‹</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </PanelCard>

                  <PanelCard title={TEXT.recentExpenses}>
                    {summary.patients.recentExpenses.length === 0 ? (
                      <EmptyState title={TEXT.noTransactions} description="" />
                    ) : (
                      <div className="grid gap-2">
                        {summary.patients.recentExpenses.slice(0, 4).map((expense) => (
                          <MobileListCard
                            key={expense.id}
                            title={expense.patientName}
                            subtitle={expense.description}
                            meta={`${translateCategory(expense.category)} • ${formatDate(expense.createdAt)}`}
                            statusBadge={<span className="rounded-full bg-rose-500/10 px-2 py-1 text-[10px] font-black text-rose-300">{formatCurrency(expense.total)}</span>}
                            primaryAction={
                              <Link href={`/patients/${expense.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold transition hover:bg-[var(--surface-4)]">
                                {TEXT.open}
                              </Link>
                            }
                          />
                        ))}
                      </div>
                    )}
                  </PanelCard>
                </section>

                <PanelCard title={TEXT.transactions}>
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <div className="flex gap-2 overflow-x-auto compact-chip-row pb-1">
                      {sectionFilters.map((filter) => (
                        <button
                          key={filter.id}
                          onClick={() => {
                            setTransactionFilter(filter.id);
                            setTransactionPage(1);
                          }}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black transition ${
                            transactionFilter === filter.id
                              ? "bg-[var(--accent)] text-slate-950"
                              : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)]"
                          }`}
                        >
                          {filter.label}
                        </button>
                      ))}
                    </div>
                    {canExport && (
                      <div className="shrink-0">
                        <ExportActions onExportExcel={handleExportExcel} excelLabel="تصدير السجل" />
                      </div>
                    )}
                  </div>

                  {summary.recentTransactions.length === 0 ? (
                    <EmptyState title={TEXT.noTransactions} description="" />
                  ) : (
                    <div className="grid gap-2">
                      {summary.recentTransactions.map((transaction) => {
                        const patientHref = transaction.patientId ? `/patients/${transaction.patientId}` : null;
                        const prisonerHref =
                          transaction.section === "general" && transaction.entityType?.toLowerCase() === "prisoner"
                            ? `/prisoners/${transaction.entityId}`
                            : null;
                        const href = patientHref || prisonerHref;
                        const statusTone =
                          transaction.section === "pharmacy"
                            ? "text-cyan-300 bg-cyan-500/10"
                            : transaction.section === "services"
                              ? "text-violet-300 bg-violet-500/10"
                              : transaction.section === "patients"
                                ? "text-sky-300 bg-sky-500/10"
                                : "text-amber-300 bg-amber-500/10";

                        return (
                          <MobileListCard
                            key={transaction.id}
                            title={transaction.label || transaction.notes || "حركة مالية"}
                            subtitle={`${transaction.patientName || TEXT.general} • ${transaction.account.name}`}
                            meta={`${transaction.account.code}${transaction.costCenter ? ` • ${transaction.costCenter.name}` : ""} • ${formatDate(transaction.date)}`}
                            statusBadge={<span className={`rounded-full px-2 py-1 text-[10px] font-black ${statusTone}`}>{formatCurrency(transaction.amount)}</span>}
                            primaryAction={
                              href ? (
                                <Link href={href} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold transition hover:bg-[var(--surface-4)]">
                                  {TEXT.record}
                                </Link>
                              ) : undefined
                            }
                            details={
                              <div className="space-y-3">
                                <div className="grid gap-2 sm:grid-cols-3">
                                  <InfoTile label="المبلغ" value={formatCurrency(transaction.amount)} />
                                  <InfoTile label="القسم" value={translateSection(transaction.section)} />
                                  <InfoTile label="التاريخ" value={formatDate(transaction.date)} />
                                </div>
                                <div className="flex justify-end gap-2 pt-1 border-t border-[var(--border-color)]/40">
                                  <button
                                    onClick={() => setSelectedVoucher({
                                      id: transaction.id,
                                      transactionType: transaction.transactionType,
                                      amount: transaction.amount,
                                      date: transaction.date,
                                      notes: transaction.notes,
                                      account: transaction.account,
                                      costCenter: transaction.costCenter,
                                      patientName: transaction.patientName,
                                      entityType: transaction.entityType,
                                      entityId: transaction.entityId
                                    })}
                                    className="rounded-[0.85rem] bg-[var(--accent)]/10 border border-[var(--accent)]/20 px-3 py-1.5 text-[10px] font-black text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-all flex items-center gap-1.5"
                                  >
                                    <span>🖨️</span>
                                    <span>طباعة السند المالي</span>
                                  </button>
                                </div>
                              </div>
                            }
                          />
                        );
                      })}

                      <div className="pt-1">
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
                </PanelCard>
              </>
            ) : null}
          </>
        ) : (
          /* Chart of Accounts Tab Contents */
          <div className="space-y-4">
            {coaLoading ? <LoadingBlock label="جاري تحميل شجرة الحسابات..." /> : null}
            {coaError ? <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">{coaError}</div> : null}

            {!coaLoading && !coaError && (
              <div className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-4 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
                {/* Search Header */}
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-sm font-black">شجرة الحسابات والترصيد المالي</h2>
                  <div className="relative w-full sm:max-w-xs">
                    <input
                      type="text"
                      placeholder="البحث برمز الحساب أو الاسم..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] pr-10 pl-4 py-2 text-xs text-white placeholder-[var(--text-muted)] focus:border-[var(--accent)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/30"
                    />
                    <span className="absolute right-3.5 top-2.5 text-[var(--text-muted)]">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                      </svg>
                    </span>
                  </div>
                </div>

                {/* Tree Column Headers */}
                <div className="flex items-center justify-between border-b border-[var(--border-color)] px-4 py-2.5 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider">
                  <div>الحساب ودليل الترميز</div>
                  <div>الرصيد المالي المجمع</div>
                </div>

                {/* Tree Accounts List */}
                {filteredRoots.length === 0 ? (
                  <EmptyState title="لا توجد حسابات تطابق البحث" description="يرجى كتابة رمز حساب أو اسم صحيح لتصفية الشجرة." />
                ) : (
                  <div className="divide-y divide-[var(--border-color)]/60">
                    {filteredRoots.map((root: any) => {
                      const children = childrenByParent[root.id] || [];
                      const isExpanded = !!expandedAccounts[root.id];
                      const hasChildren = children.length > 0;

                      const query = searchQuery.trim().toLowerCase();
                      const filteredChildren = searchQuery 
                        ? children.filter((c: any) => c.name.toLowerCase().includes(query) || c.code.toLowerCase().includes(query))
                        : children;

                      return (
                        <div key={root.id} className="transition-colors hover:bg-[var(--surface-2)]/10">
                          {/* Parent/Root Row */}
                          <div 
                            onClick={() => hasChildren && toggleExpand(root.id)}
                            className={`flex items-center justify-between px-4 py-3.5 transition cursor-pointer select-none ${hasChildren ? "hover:bg-[var(--surface-3)]/30" : "pointer-events-none"}`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              {hasChildren ? (
                                <span className="text-[var(--text-muted)] shrink-0 transition-transform duration-200" style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}>
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="3" stroke="currentColor" className="w-3 h-3">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                  </svg>
                                </span>
                              ) : (
                                <span className="w-3 h-3 shrink-0" />
                              )}

                              <span className="rounded-full bg-[var(--surface-3)] px-2 py-0.5 text-[10px] font-bold font-mono text-[var(--accent)] shrink-0">
                                {root.code}
                              </span>

                              <span className="text-xs font-black text-white truncate">{root.name}</span>

                              <span className={`rounded-full px-2 py-0.5 text-[9px] font-black shrink-0 ${getTypeBadgeClass(root.type)}`}>
                                {translateType(root.type)}
                              </span>
                            </div>

                            <span className="text-xs font-black text-white shrink-0 font-mono">
                              {formatCurrency(root.balance)}
                            </span>
                          </div>

                          {/* Level 2 Sub-accounts (Leafs) */}
                          {isExpanded && filteredChildren.length > 0 && (
                            <div className="bg-[rgba(10,25,47,0.4)] border-t border-[var(--border-color)]/40 divide-y divide-[var(--border-color)]/30">
                              {filteredChildren.map((child: any) => (
                                <div 
                                  key={child.id}
                                  className="flex items-center justify-between pr-10 pl-4 py-3 hover:bg-[var(--surface-3)]/20 transition relative"
                                >
                                  {/* Sub-tree link line helper */}
                                  <div className="absolute right-6 top-0 bottom-0 w-px bg-[var(--border-color)]/30 shrink-0" />
                                  
                                  <div className="flex items-center gap-2.5 min-w-0 z-10">
                                    <span className="rounded-full bg-[var(--surface-3)]/60 border border-[var(--border-color)]/50 px-2 py-0.5 text-[9px] font-bold font-mono text-[var(--text-soft)] shrink-0">
                                      {child.code}
                                    </span>

                                    <span className="text-xs font-bold text-[var(--text-soft)] truncate">{child.name}</span>
                                  </div>

                                  <span className="text-xs font-bold text-[var(--text-soft)] shrink-0 font-mono z-10">
                                    {formatCurrency(child.balance)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        
        {selectedVoucher && (
          <OverlayPanel
            title="معاينة السند المالي"
            description="سند مالي رسمي معتمد جاهز للطباعة والتصدير بتنسيق A4."
            onClose={() => setSelectedVoucher(null)}
          >
            <FinancialVoucher
              transaction={selectedVoucher}
              organizationName={printSettings.organizationName}
              logoUrl={printSettings.logoUrl}
              stampUrl={printSettings.stampUrl}
              signatureUrl={printSettings.signatureUrl}
              contactPhone={printSettings.contactPhone}
              onClose={() => setSelectedVoucher(null)}
            />
          </OverlayPanel>
        )}
      </div>
    </ProtectedPage>
  );
}

function OverlayPanel({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#07111f] p-5 shadow-[0_32px_90px_rgba(2,8,23,0.45)]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-white">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-400">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-200"
          >
            إغلاق
          </button>
        </div>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  accent,
}: {
  title: string;
  value: string;
  accent: "sky" | "rose" | "emerald" | "violet";
}) {
  const colorMap: Record<string, string> = {
    sky: "text-sky-300 bg-sky-500/10",
    rose: "text-rose-300 bg-rose-500/10",
    emerald: "text-emerald-300 bg-emerald-500/10",
    violet: "text-violet-300 bg-violet-500/10",
  };

  return (
    <div className="rounded-[1.25rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
      <div className={`mb-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-black ${colorMap[accent]}`}>{title}</div>
      <p className="compact-clamp-1 text-base font-black text-white">{value}</p>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-2.5">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function PanelCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
      <h2 className="mb-3 text-sm font-black">{title}</h2>
      {children}
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-3)] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function translateSection(section: "patients" | "pharmacy" | "services" | "general") {
  if (section === "patients") return "المرضى";
  if (section === "pharmacy") return "الصيدلية";
  if (section === "services") return "الخدمات";
  return TEXT.general;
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

function getTypeBadgeClass(type: string) {
  const norm = type.toLowerCase();
  if (norm === "expense") return "bg-rose-500/10 text-rose-300 border border-rose-500/20";
  if (norm === "revenue" || norm === "income") return "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20";
  if (norm === "asset") return "bg-sky-500/10 text-sky-300 border border-sky-500/20";
  if (norm === "liability") return "bg-amber-500/10 text-amber-300 border border-amber-500/20";
  return "bg-violet-500/10 text-violet-300 border border-violet-500/20";
}

function translateType(type: string) {
  const norm = type.toLowerCase();
  if (norm === "expense") return "مصروف";
  if (norm === "revenue" || norm === "income") return "إيراد";
  if (norm === "asset") return "أصل";
  if (norm === "liability") return "التزام";
  if (norm === "equity") return "حقوق ملكية";
  return "حساب";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ar-YE", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
