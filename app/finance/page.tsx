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
    distribution: Array<{
      category: string;
      total: number;
    }>;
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
  { id: "all", label: "ظƒظ„ ط§ظ„ط­ط±ظƒط§طھ" },
  { id: "patients", label: "ط§ظ„ظ…ط±ط¶ظ‰" },
  { id: "pharmacy", label: "ط§ظ„طµظٹط¯ظ„ظٹط©" },
  { id: "services", label: "ط§ظ„ط®ط¯ظ…ط§طھ" },
  { id: "general", label: "ط¹ط§ظ…" },
] as const;

export default function FinancePage() {
  const { user } = useCurrentUser();
  const [summary, setSummary] = useState<FinanceSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transactionFilter, setTransactionFilter] =
    useState<(typeof sectionFilters)[number]["id"]>("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionMeta, setTransactionMeta] = useState({
    page: 1,
    take: 8,
    total: 0,
    totalPages: 1,
  });
  const summaryCacheRef = useRef(
    new Map<string, { data: FinanceSummaryPayload; meta: typeof transactionMeta }>(),
  );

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
        headers: {
          Accept: "application/json; charset=utf-8",
        },
      });

      const payload = (await response.json()) as FinanceSummaryResponse;
      if (!response.ok || !payload.data) {
        throw new Error(payload.error || "طھط¹ط°ط± طھط­ظ…ظٹظ„ ظ„ظˆط­ط© ط§ظ„ظ…ط§ظ„ظٹط©.");
      }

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
      setError(loadFailure instanceof Error ? loadFailure.message : "طھط¹ط°ط± طھط­ظ…ظٹظ„ ظ„ظˆط­ط© ط§ظ„ظ…ط§ظ„ظٹط©.");
    } finally {
      setLoading(false);
    }
  }, [transactionFilter, transactionMeta.take, transactionPage]);

  useEffect(() => {
    void loadSummary(transactionFilter, transactionPage);
  }, [loadSummary, transactionFilter, transactionPage]);

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">ط§ظ„ط¥ط¯ط§ط±ط© ط§ظ„ظ…ط§ظ„ظٹط©</p>
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-3xl font-black md:text-5xl">ظ„ظˆط­ط© ظ…ط§ظ„ظٹط© ظ…طھط±ط§ط¨ط·ط© ظ…ط¹ ط§ظ„ظ…ط±ط¶ظ‰ ظˆط§ظ„ط®ط¯ظ…ط§طھ ظˆط§ظ„طµظٹط¯ظ„ظٹط©</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                ظƒظ„ ط±ظ‚ظ… ظ‡ظ†ط§ ظ…ط¨ظ†ظٹ ط¹ظ„ظ‰ ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط§ظ„ط© ظˆظ…طµط±ظˆظپط§طھظ‡ط§ ظˆط­ط±ظƒط§طھظ‡ط§ ط§ظ„ظ…ط§ظ„ظٹط© ظˆط­ط³ط§ط¨ظ‡ط§ ط§ظ„ظ…ط­ط§ط³ط¨ظٹ
                ظˆظ…ط±ظƒط² طھظƒظ„ظپطھظ‡ط§ ظ…ظ† ظ†ظپط³ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظپط¹ظ„ظٹط©.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void loadSummary(transactionFilter, transactionPage, true)}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                طھط­ط¯ظٹط« ط§ظ„ط¨ظٹط§ظ†ط§طھ
              </button>
              {canExport ? (
                <Link
                  href="/reports"
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950"
                >
                  ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط§ظ„ظٹط©
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {loading ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ظ„ظˆط­ط© ط§ظ„ظ…ط§ظ„ظٹط©..." /> : null}
        {error ? (
          <div className="rounded-[1.6rem] border border-red-500/25 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        {summary ? (
          <>
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-black">ظ…ط§ظ„ظٹط© ط§ظ„ظ…ط±ط¶ظ‰</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ" value={formatCurrency(summary.patients.approved)} />
                <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپط§طھ" value={formatCurrency(summary.patients.spent)} />
                <MetricCard title="ط§ظ„ظ…طھط¨ظ‚ظٹ" value={formatCurrency(summary.patients.remaining)} />
                <MetricCard title="طھط¬ط§ظˆط² ط§ظ„ط³ظ‚ظپ" value={String(summary.patients.casesOverLimit)} />
                <MetricCard title="ظ‚ط±ظٹط¨ط© ظ…ظ† ط§ظ„ط§ظ†طھظ‡ط§ط،" value={String(summary.patients.casesNearLimit)} />
                <MetricCard title="ط¹ط¯ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ" value={String(summary.patients.approvalCount)} />
              </div>
            </section>

            <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
              <Card title="طھظ†ط¨ظٹظ‡ط§طھ ط§ظ„ظ…ط±ط¶ظ‰" description="ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„طھظٹ طھط¬ط§ظˆط²طھ ط§ظ„ط³ظ‚ظپ ط£ظˆ ظ‚ط§ط±ط¨طھ ط¹ظ„ظ‰ ط§ظ†طھظ‡ط§ط، ط§ظ„ط§ط¹طھظ…ط§ط¯.">
                {summary.patients.alerts.length === 0 ? (
                  <EmptyState title="ظ„ط§ طھظˆط¬ط¯ طھظ†ط¨ظٹظ‡ط§طھ ط­ط±ط¬ط©" description="ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ظ…ط§ظ„ظٹط© ط¶ظ…ظ† ط§ظ„ظˆط¶ط¹ ط§ظ„ط·ط¨ظٹط¹ظٹ ط­ط§ظ„ظٹظ‹ط§." />
                ) : (
                  <div className="space-y-3">
                    {summary.patients.alerts.map((alert) => (
                      <Link
                        key={`${alert.caseId}-${alert.type}`}
                        href={`/patients/${alert.id}`}
                        className={`block rounded-[1.3rem] border px-4 py-4 ${
                          alert.type === "danger"
                            ? "border-red-500/25 bg-red-500/10 text-red-100"
                            : "border-amber-400/25 bg-amber-400/10 text-amber-100"
                        }`}
                      >
                        <p className="font-black">{alert.patientName}</p>
                        <p className="mt-1 text-sm">{alert.caseLabel}</p>
                        <p className="mt-2 text-sm">{alert.message}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="طھظˆط²ظٹط¹ ط§ظ„ظ…طµط±ظˆظپط§طھ" description="ط¥ط¬ظ…ط§ظ„ظٹ ظ…طµط±ظˆظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰ ط­ط³ط¨ ط§ظ„طھطµظ†ظٹظپ ط§ظ„ظ…ط§ظ„ظٹ.">
                {summary.patients.distribution.length === 0 ? (
                  <EmptyState title="ظ„ط§ ظٹظˆط¬ط¯ طھظˆط²ظٹط¹ ط¨ط¹ط¯" description="ط³ظٹط¸ظ‡ط± ط§ظ„طھظˆط²ظٹط¹ ط¨ط¹ط¯ ط¥ظ†ط´ط§ط، ظ…طµط±ظˆظپط§طھ ظˆط®ط¯ظ…ط§طھ ظ…ط±طھط¨ط·ط© ط¨ط§ظ„ط­ط§ظ„ط§طھ." />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {summary.patients.distribution.map((row) => (
                      <div key={row.category} className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                        <p className="text-sm text-[var(--muted)]">{translateCategory(row.category)}</p>
                        <p className="mt-2 text-xl font-black">{formatCurrency(row.total)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
              <Card title="ط¢ط®ط± ظ…طµط±ظˆظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰" description="ظƒظ„ ظ…طµط±ظˆظپ ظ‚ط§ط¨ظ„ ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ظ…ظ„ظپ ط§ظ„ظ…ط±ظٹط¶ ظ…ط¨ط§ط´ط±ط©.">
                {summary.patients.recentExpenses.length === 0 ? (
                  <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ظ…طµط±ظˆظپط§طھ" description="ط³طھط¸ظ‡ط± ظ‡ظ†ط§ ط¢ط®ط± ط§ظ„ظ…طµط±ظˆظپط§طھ ط§ظ„ظ…ط±طھط¨ط·ط© ط¨ظ…ظ„ظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰." />
                ) : (
                  <div className="space-y-3">
                    {summary.patients.recentExpenses.map((expense) => (
                      <MobileListCard key={expense.id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-black">{expense.patientName}</p>
                            <p className="mt-1 text-sm text-[var(--muted)]">
                              {expense.description} آ· {translateCategory(expense.category)}
                            </p>
                          </div>
                          <div className="text-left">
                            <p className="font-black text-[var(--accent-strong)]">{formatCurrency(expense.total)}</p>
                            <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(expense.createdAt)}</p>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <Link href={`/patients/${expense.patientId}`} className="text-sm font-bold text-[var(--accent-strong)]">
                            ظپطھط­ ط§ظ„ظ…ظ„ظپ
                          </Link>
                          <Link href={`/patients/${expense.patientId}?tab=report&invoice=1`} className="text-sm font-bold text-[var(--accent)]">
                            ظپطھط­ ط§ظ„ظپط§طھظˆط±ط©
                          </Link>
                        </div>
                      </MobileListCard>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط£ط­ط¯ط«" description="ظ…ظ„ط®طµ ط³ط±ظٹط¹ ظ„ط¢ط®ط± ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط¹ظ„ط§ط¬ظٹط© ظˆط­ط±ظƒطھظ‡ط§ ط§ظ„ظ…ط§ظ„ظٹط©.">
                {summary.patients.recentCases.length === 0 ? (
                  <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط­ط§ظ„ط§طھ" description="ط³ظٹط¸ظ‡ط± ظ‡ظ†ط§ ط¢ط®ط± ظ…ظ„ظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰ ط§ظ„ظ…ط±طھط¨ط·ط© ط¨ظ…ط§ظ„ظٹط© ظپط¹ظ„ظٹط©." />
                ) : (
                  <div className="space-y-3">
                    {summary.patients.recentCases.map((patientCase) => (
                      <MobileListCard key={patientCase.id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-black">{patientCase.patientName}</p>
                            <p className="mt-1 text-sm text-[var(--muted)]">{patientCase.caseType}</p>
                          </div>
                          <div className="text-left text-sm">
                            <p>{formatCurrency(patientCase.approved)}</p>
                            <p className="text-[var(--muted)]">{formatCurrency(patientCase.spent)}</p>
                            <p className="text-[var(--accent-strong)]">{formatCurrency(patientCase.remaining)}</p>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <Link href={`/patients/${patientCase.patientId}`} className="text-sm font-bold text-[var(--accent-strong)]">
                            ظپطھط­ ط§ظ„ظ…ظ„ظپ
                          </Link>
                          <Link href={`/patients/${patientCase.patientId}?tab=report&invoice=1`} className="text-sm font-bold text-[var(--accent)]">
                            ظپطھط­ ط§ظ„ظپط§طھظˆط±ط©
                          </Link>
                        </div>
                      </MobileListCard>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
              <Card title="ظ…ط§ظ„ظٹط© ط§ظ„ط³ط¬ظ†ط§ط،" description="طھط¸ظ‡ط± ظ…ظ†ظپطµظ„ط© طھظ…ط§ظ…ظ‹ط§ ط¹ظ† ظ…ط§ظ„ظٹط© ط§ظ„ظ…ط±ط¶ظ‰ ط¹ظ†ط¯ ظˆط¬ظˆط¯ ط¨ظٹط§ظ†ط§طھ.">
                {!summary.prisoners ? (
                  <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط¨ظٹط§ظ†ط§طھ ط³ط¬ظˆظ†" description="ظ„ظ… ظٹطھظ… ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ظ…ط§ظ„ظٹط© ظ…ط±طھط¨ط·ط© ط¨ط§ظ„ط³ط¬ظ†ط§ط، ط­ط§ظ„ظٹظ‹ط§." />
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯" value={formatCurrency(summary.prisoners.approved)} compact />
                      <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپ" value={formatCurrency(summary.prisoners.spent)} compact />
                      <MetricCard title="ط§ظ„ظ…طھط¨ظ‚ظٹ" value={formatCurrency(summary.prisoners.remaining)} compact />
                    </div>
                    <div className="space-y-3">
                      {summary.prisoners.recent.map((prisoner) => (
                        <MobileListCard key={prisoner.id}>
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-black">{prisoner.name}</p>
                              <p className="mt-1 text-sm text-[var(--muted)]">ظ…ظ„ظپ ط³ط¬ظٹظ† ظ…ط§ظ„ظٹ ظ…ط³طھظ‚ظ„</p>
                            </div>
                            <div className="text-left text-sm">
                              <p>{formatCurrency(prisoner.approved)}</p>
                              <p className="text-[var(--muted)]">{formatCurrency(prisoner.spent)}</p>
                              <p className="text-[var(--accent-strong)]">{formatCurrency(prisoner.remaining)}</p>
                            </div>
                          </div>
                          <div className="mt-4">
                            <Link href={`/prisoners/${prisoner.id}`} className="text-sm font-bold text-[var(--accent-strong)]">
                              ظپطھط­ ط§ظ„ط³ط¬ظ„
                            </Link>
                          </div>
                        </MobileListCard>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              <Card title="ط§ظ„ظ…ط§ظ„ظٹط© ط§ظ„ط¹ط§ظ…ط©" description="ظ…ظ„ط®طµ ط§ظ„ط¥ظ†ظپط§ظ‚ ط§ظ„ط¹ط§ظ… ط؛ظٹط± ط§ظ„ظ…ط±طھط¨ط· ظ…ط¨ط§ط´ط±ط© ط¨ظ…ظ„ظپ ظ…ط±ظٹط¶.">
                {!summary.general.hasData ? (
                  <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط¨ظٹط§ظ†ط§طھ ط¹ط§ظ…ط©" description="ظ„ط§ طھظˆط¬ط¯ ط­ط±ظƒط§طھ ظ…ط§ظ„ظٹط© ط¹ط§ظ…ط© ظƒط§ظپظٹط© ظ„ط¹ط±ط¶ ظ…ظ„ط®طµ ظ…ظ†ظپطµظ„ ط­ط§ظ„ظٹظ‹ط§." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-3">
                    <MetricCard title="ط§ظ„طµط±ظپ ط§ظ„ظ…ط¨ط§ط´ط± ظ…ظ† ط§ظ„طµظٹط¯ظ„ظٹط©" value={formatCurrency(summary.general.pharmacyDirectSpent)} compact />
                    <MetricCard title="ط§ظ„ط¹ظ„ط§ط¬ ط§ظ„ط®ط§ط±ط¬ظٹ" value={formatCurrency(summary.general.externalTreatmentSpent)} compact />
                    <MetricCard title="ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ" value={formatCurrency(summary.general.suppliesSpent)} compact />
                  </div>
                )}
              </Card>
            </section>

            <Card title="ط¢ط®ط± ط§ظ„ط­ط±ظƒط§طھ ط§ظ„ظ…ط§ظ„ظٹط©" description="ظپظ„طھط±ط© ط³ط±ظٹط¹ط© ط¨ظٹظ† ط§ظ„ظ…ط±ط¶ظ‰ ظˆط§ظ„طµظٹط¯ظ„ظٹط© ظˆط§ظ„ط®ط¯ظ…ط§طھ ظˆط§ظ„ط¹ط§ظ… ظ…ط¹ pagination ظˆط§ط¶ط­.">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3">
                  {sectionFilters.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => {
                        setTransactionFilter(filter.id);
                        setTransactionPage(1);
                      }}
                      className={`rounded-full px-4 py-2 text-sm font-bold ${
                        transactionFilter === filter.id
                          ? "bg-[var(--accent)] text-slate-950"
                          : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)]"
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
                <div className="text-sm text-[var(--muted)]">
                  ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹ: <span className="font-black text-[var(--text-primary)]">{transactionMeta.total}</span>
                  {" آ· "}
                  ط§ظ„طµظپط­ط©: <span className="font-black text-[var(--text-primary)]">{transactionMeta.page}/{transactionMeta.totalPages}</span>
                </div>
              </div>

              {summary.recentTransactions.length === 0 ? (
                <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط­ط±ظƒط§طھ" description="ظ„ظ… ظٹطھظ… ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط­ط±ظƒط§طھ ظ…ط§ظ„ظٹط© ط¶ظ…ظ† ظ‡ط°ط§ ط§ظ„ظپظ„طھط±." />
              ) : (
                <>
                  <>
                    <div className="hidden lg:block">
                      <DataTable
                        columns={[
                          { key: "details", label: "ط§ظ„طھظپط§طµظٹظ„", align: "right" },
                          { key: "account", label: "ط§ظ„ط­ط³ط§ط¨", align: "right" },
                          { key: "amount", label: "ط§ظ„ظ…ط¨ظ„ط؛", align: "right" },
                          { key: "actions", label: "ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ", align: "right" },
                        ]}
                      >
                        {summary.recentTransactions.map((transaction) => {
                          const patientHref = transaction.patientId ? `/patients/${transaction.patientId}` : null;
                          const prisonerHref =
                            transaction.section === "general" && transaction.entityType?.toLowerCase() === "prisoner"
                              ? `/prisoners/${transaction.entityId}`
                              : null;
                          const href = patientHref || prisonerHref;

                          return (
                            <tr key={transaction.id} className="border-b border-[var(--border-color)]/70 align-top last:border-b-0 hover:bg-white/5 transition-colors">
                              <td className="px-4 py-4">
                                <p className="font-black text-[var(--text-primary)]">{transaction.label || transaction.notes || "ط­ط±ظƒط© ظ…ط§ظ„ظٹط©"}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">
                                  {transaction.patientName || "ط­ط±ظƒط© ط¹ط§ظ…ط©"} آ· {sectionLabel(transaction.section)}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                <p className="font-bold text-[var(--text-primary)]">{transaction.account.name}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">
                                  {transaction.account.code}
                                  {transaction.costCenter ? ` آ· ${transaction.costCenter.name}` : ""}
                                </p>
                              </td>
                              <td className="px-4 py-4 text-left">
                                <p className="font-black text-[var(--accent-strong)]">{formatCurrency(transaction.amount)}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(transaction.date)}</p>
                              </td>
                              <td className="px-4 py-4">
                                {href ? (
                                  <div className="flex flex-wrap gap-2">
                                    <Link href={href} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                      {patientHref ? "ظپطھط­ ط§ظ„ظ…ظ„ظپ" : "ظپطھط­ ط§ظ„ط³ط¬ظ„"}
                                    </Link>
                                    {patientHref ? (
                                      <Link href={`${patientHref}?tab=report&invoice=1`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                        ظپطھط­ ط§ظ„ظپط§طھظˆط±ط©
                                      </Link>
                                    ) : null}
                                  </div>
                                ) : null}
                              </td>
                            </tr>
                          );
                        })}
                      </DataTable>
                    </div>
                    <div className="grid gap-4 lg:hidden">
                      {summary.recentTransactions.map((transaction) => {
                        const patientHref = transaction.patientId ? `/patients/${transaction.patientId}` : null;
                        const prisonerHref =
                          transaction.section === "general" && transaction.entityType?.toLowerCase() === "prisoner"
                            ? `/prisoners/${transaction.entityId}`
                            : null;
                        const href = patientHref || prisonerHref;

                        return (
                          <MobileListCard key={transaction.id}>
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <p className="font-black">{transaction.label || transaction.notes || "ط­ط±ظƒط© ظ…ط§ظ„ظٹط©"}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">
                                  {transaction.patientName || "ط­ط±ظƒط© ط¹ط§ظ…ط©"} آ· {sectionLabel(transaction.section)}
                                </p>
                                <p className="mt-2 text-sm text-[var(--muted)]">
                                  {transaction.account.name} - {transaction.account.code}
                                  {transaction.costCenter ? ` آ· ${transaction.costCenter.name}` : ""}
                                </p>
                              </div>
                              <div className="sm:text-left">
                                <p className="font-black text-[var(--accent-strong)]">{formatCurrency(transaction.amount)}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(transaction.date)}</p>
                              </div>
                            </div>
                            {href ? (
                              <div className="mt-4 flex flex-wrap gap-2">
                                <Link href={href} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                  {patientHref ? "ظپطھط­ ط§ظ„ظ…ظ„ظپ" : "ظپطھط­ ط§ظ„ط³ط¬ظ„"}
                                </Link>
                                {patientHref ? (
                                  <Link href={`${patientHref}?tab=report&invoice=1`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                    ظپطھط­ ط§ظ„ظپط§طھظˆط±ط©
                                  </Link>
                                ) : null}
                              </div>
                            ) : null}
                          </MobileListCard>
                        );
                      })}
                    </div>
                  </>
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
                </>
              )}
            </Card>
          </>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function Card({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="glass-panel p-6">
      <div className="mb-5">
        <h2 className="text-2xl font-black">{title}</h2>
        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function MetricCard({
  title,
  value,
  compact = false,
}: {
  title: string;
  value: string;
  compact?: boolean;
}) {
  return (
    <div className={`glass-panel ${compact ? "p-4" : "p-5"}`}>
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h3 className={`mt-3 font-black ${compact ? "text-xl" : "text-3xl"}`}>{value}</h3>
    </div>
  );
}

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "ظپط­ظˆطµط§طھ";
  if (normalized.includes("radio")) return "ط£ط´ط¹ط©";
  if (normalized.includes("medic")) return "ط£ط¯ظˆظٹط©";
  if (normalized.includes("surg")) return "ط¹ظ…ظ„ظٹط§طھ";
  if (normalized.includes("emer")) return "ط·ظˆط§ط±ط¦";
  if (normalized.includes("compan")) return "ظ…ط±ط§ظپظ‚";
  if (normalized.includes("admin")) return "ط¥ط¯ط§ط±ظٹ";
  if (normalized.includes("trans")) return "ظ†ظ‚ظ„";
  return "ظ…طµط±ظˆظپط§طھ ط£ط®ط±ظ‰";
}

function sectionLabel(section: FinanceSummaryPayload["recentTransactions"][number]["section"]) {
  if (section === "patients") return "ط§ظ„ظ…ط±ط¶ظ‰";
  if (section === "pharmacy") return "ط§ظ„طµظٹط¯ظ„ظٹط©";
  if (section === "services") return "ط§ظ„ط®ط¯ظ…ط§طھ";
  return "ط¹ط§ظ…";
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

