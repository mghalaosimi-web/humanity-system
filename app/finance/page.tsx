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
  title: "\u0627\u0644\u0645\u0627\u0644\u064a\u0629",
  subtitle: "\u0645\u062a\u0627\u0628\u0639\u0629\u0020\u0627\u0644\u0625\u064a\u0631\u0627\u062f\u0627\u062a\u0020\u0648\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a\u0020\u0648\u0627\u0644\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u0627\u0644\u064a\u0629\u0020\u0628\u0634\u0643\u0644\u0020\u0645\u0636\u063a\u0648\u0637\u0020\u0648\u0648\u0627\u0636\u062d\u002e",
  refresh: "\u062a\u062d\u062f\u064a\u062b",
  reports: "\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631",
  loading: "\u062c\u0627\u0631\u064a\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e\u002e\u002e",
  loadError: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0644\u0648\u062d\u0629\u0020\u0627\u0644\u0645\u0627\u0644\u064a\u0629\u002e",
  total: "\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a",
  income: "\u0627\u0644\u0625\u064a\u0631\u0627\u062f\u0627\u062a",
  expenses: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a",
  balance: "\u0627\u0644\u0631\u0635\u064a\u062f",
  patientsFinance: "\u0645\u0627\u0644\u064a\u0629\u0020\u0627\u0644\u0645\u0631\u0636\u0649",
  criticalAlerts: "\u062a\u0646\u0628\u064a\u0647\u0627\u062a\u0020\u0645\u0627\u0644\u064a\u0629",
  recentExpenses: "\u0622\u062e\u0631\u0020\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a",
  transactions: "\u0627\u0644\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u0627\u0644\u064a\u0629",
  noAlerts: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u062a\u0646\u0628\u064a\u0647\u0627\u062a",
  noAlertsDescription: "\u0627\u0644\u0648\u0636\u0639\u0020\u0627\u0644\u0645\u0627\u0644\u064a\u0020\u0645\u0633\u062a\u0642\u0631\u0020\u062d\u0627\u0644\u064a\u064b\u0627\u002e",
  noTransactions: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0645\u0627\u0644\u064a\u0629",
  open: "\u0641\u062a\u062d",
  record: "\u0627\u0644\u0633\u062c\u0644",
  general: "\u0639\u0627\u0645",
} as const;

const sectionFilters = [
  { id: "all", label: "\u0627\u0644\u0643\u0644" },
  { id: "patients", label: "\u0627\u0644\u0645\u0631\u0636\u0649" },
  { id: "pharmacy", label: "\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629" },
  { id: "services", label: "\u0627\u0644\u062e\u062f\u0645\u0627\u062a" },
  { id: "general", label: "\u0639\u0627\u0645" },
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

  useEffect(() => {
    void loadSummary(transactionFilter, transactionPage);
  }, [loadSummary, transactionFilter, transactionPage]);

  const totalIncome = summary ? summary.patients.approved + (summary.prisoners?.approved ?? 0) : 0;
  const totalExpenses = summary
    ? summary.patients.spent + (summary.prisoners?.spent ?? 0) + summary.general.pharmacyDirectSpent + summary.general.externalTreatmentSpent + summary.general.suppliesSpent
    : 0;
  const totalBalance = summary ? totalIncome - totalExpenses : 0;

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-4">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">{TEXT.title}</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-2">{TEXT.subtitle}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => void loadSummary(transactionFilter, transactionPage, true)}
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
                <MiniMetric label="\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0627\u062a" value={formatCurrency(summary.patients.approved)} />
                <MiniMetric label="\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a" value={formatCurrency(summary.patients.spent)} />
                <MiniMetric label="\u0627\u0644\u0645\u062a\u0628\u0642\u064a" value={formatCurrency(summary.patients.remaining)} />
                <MiniMetric label="\u062a\u062c\u0627\u0648\u0632\u0020\u0627\u0644\u0633\u0642\u0641" value={String(summary.patients.casesOverLimit)} />
                <MiniMetric label="\u0642\u0631\u064a\u0628\u0629\u0020\u0645\u0646\u0020\u0627\u0644\u062d\u062f" value={String(summary.patients.casesNearLimit)} />
                <MiniMetric label="\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631" value={formatCurrency(summary.general.pharmacyDirectSpent)} />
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
                        className={`flex items-center justify-between rounded-[1rem] border p-3 ${alert.type === "danger" ? "border-rose-500/30 bg-rose-500/10" : "border-amber-400/30 bg-amber-400/10"}`}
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
                          <Link href={`/patients/${expense.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">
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
              <div className="mb-3 flex gap-2 overflow-x-auto compact-chip-row pb-1">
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
                        title={transaction.label || transaction.notes || "\u062d\u0631\u0643\u0629\u0020\u0645\u0627\u0644\u064a\u0629"}
                        subtitle={`${transaction.patientName || TEXT.general} • ${transaction.account.name}`}
                        meta={`${transaction.account.code}${transaction.costCenter ? ` • ${transaction.costCenter.name}` : ""} • ${formatDate(transaction.date)}`}
                        statusBadge={<span className={`rounded-full px-2 py-1 text-[10px] font-black ${statusTone}`}>{formatCurrency(transaction.amount)}</span>}
                        primaryAction={
                          href ? (
                            <Link href={href} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">
                              {TEXT.record}
                            </Link>
                          ) : undefined
                        }
                        details={
                          <div className="grid gap-2 sm:grid-cols-3">
                            <InfoTile label="\u0627\u0644\u0645\u0628\u0644\u063a" value={formatCurrency(transaction.amount)} />
                            <InfoTile label="\u0627\u0644\u0642\u0633\u0645" value={translateSection(transaction.section)} />
                            <InfoTile label="\u0627\u0644\u062a\u0627\u0631\u064a\u062e" value={formatDate(transaction.date)} />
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
      </div>
    </ProtectedPage>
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
  if (section === "patients") return "\u0627\u0644\u0645\u0631\u0636\u0649";
  if (section === "pharmacy") return "\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629";
  if (section === "services") return "\u0627\u0644\u062e\u062f\u0645\u0627\u062a";
  return TEXT.general;
}

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "\u0641\u062d\u0648\u0635\u0627\u062a";
  if (normalized.includes("radio")) return "\u0623\u0634\u0639\u0629";
  if (normalized.includes("medic")) return "\u0623\u062f\u0648\u064a\u0629";
  if (normalized.includes("surg")) return "\u0639\u0645\u0644\u064a\u0627\u062a";
  if (normalized.includes("emer")) return "\u0637\u0648\u0627\u0631\u0626";
  if (normalized.includes("compan")) return "\u0645\u0631\u0627\u0641\u0642";
  if (normalized.includes("admin")) return "\u0625\u062f\u0627\u0631\u064a";
  if (normalized.includes("trans")) return "\u0646\u0642\u0644";
  return "\u0623\u062e\u0631\u0649";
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
