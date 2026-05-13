"use client";

import { useEffect, useState } from "react";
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
  { id: "all", label: "كل الحركات" },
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
  const [transactionFilter, setTransactionFilter] =
    useState<(typeof sectionFilters)[number]["id"]>("all");
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionMeta, setTransactionMeta] = useState({
    page: 1,
    take: 8,
    total: 0,
    totalPages: 1,
  });

  const canExport = !!user && canUserPerform(user, "finance", "export");

  async function loadSummary(section = transactionFilter, page = transactionPage) {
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
        throw new Error(payload.error || "تعذر تحميل لوحة المالية.");
      }

      setSummary(payload.data);
      setTransactionMeta({
        page: payload.meta?.recentTransactions?.page ?? 1,
        take: payload.meta?.recentTransactions?.take ?? 8,
        total: payload.meta?.recentTransactions?.total ?? 0,
        totalPages: payload.meta?.recentTransactions?.totalPages ?? 1,
      });
    } catch (loadFailure) {
      setError(loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل لوحة المالية.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSummary(transactionFilter, transactionPage);
  }, [transactionFilter, transactionPage]);

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">الإدارة المالية</p>
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-3xl font-black md:text-5xl">لوحة مالية مترابطة مع المرضى والخدمات والصيدلية</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                كل رقم هنا مبني على اعتماد الحالة ومصروفاتها وحركاتها المالية وحسابها المحاسبي
                ومركز تكلفتها من نفس البيانات الفعلية.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void loadSummary()}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-bold text-[var(--text-primary)]"
              >
                تحديث البيانات
              </button>
              {canExport ? (
                <Link
                  href="/reports"
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950"
                >
                  التقارير المالية
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {loading ? <LoadingBlock label="جارٍ تحميل لوحة المالية..." /> : null}
        {error ? (
          <div className="rounded-[1.6rem] border border-red-500/25 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        {summary ? (
          <>
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-black">مالية المرضى</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                <MetricCard title="إجمالي الاعتمادات" value={formatCurrency(summary.patients.approved)} />
                <MetricCard title="إجمالي المصروفات" value={formatCurrency(summary.patients.spent)} />
                <MetricCard title="المتبقي" value={formatCurrency(summary.patients.remaining)} />
                <MetricCard title="تجاوز السقف" value={String(summary.patients.casesOverLimit)} />
                <MetricCard title="قريبة من الانتهاء" value={String(summary.patients.casesNearLimit)} />
                <MetricCard title="عدد الاعتمادات" value={String(summary.patients.approvalCount)} />
              </div>
            </section>

            <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
              <Card title="تنبيهات المرضى" description="الحالات التي تجاوزت السقف أو قاربت على انتهاء الاعتماد.">
                {summary.patients.alerts.length === 0 ? (
                  <EmptyState title="لا توجد تنبيهات حرجة" description="كل الحالات المالية ضمن الوضع الطبيعي حاليًا." />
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

              <Card title="توزيع المصروفات" description="إجمالي مصروفات المرضى حسب التصنيف المالي.">
                {summary.patients.distribution.length === 0 ? (
                  <EmptyState title="لا يوجد توزيع بعد" description="سيظهر التوزيع بعد إنشاء مصروفات وخدمات مرتبطة بالحالات." />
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
              <Card title="آخر مصروفات المرضى" description="كل مصروف قابل للوصول إلى ملف المريض مباشرة.">
                {summary.patients.recentExpenses.length === 0 ? (
                  <EmptyState title="لا توجد مصروفات" description="ستظهر هنا آخر المصروفات المرتبطة بملفات المرضى." />
                ) : (
                  <div className="space-y-3">
                    {summary.patients.recentExpenses.map((expense) => (
                      <MobileListCard key={expense.id}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-black">{expense.patientName}</p>
                            <p className="mt-1 text-sm text-[var(--muted)]">
                              {expense.description} · {translateCategory(expense.category)}
                            </p>
                          </div>
                          <div className="text-left">
                            <p className="font-black text-[var(--accent-strong)]">{formatCurrency(expense.total)}</p>
                            <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(expense.createdAt)}</p>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <Link href={`/patients/${expense.patientId}`} className="text-sm font-bold text-[var(--accent-strong)]">
                            فتح الملف
                          </Link>
                          <Link href={`/patients/${expense.patientId}?tab=report&invoice=1`} className="text-sm font-bold text-[var(--accent)]">
                            فتح الفاتورة
                          </Link>
                        </div>
                      </MobileListCard>
                    ))}
                  </div>
                )}
              </Card>

              <Card title="الحالات الأحدث" description="ملخص سريع لآخر الحالات العلاجية وحركتها المالية.">
                {summary.patients.recentCases.length === 0 ? (
                  <EmptyState title="لا توجد حالات" description="سيظهر هنا آخر ملفات المرضى المرتبطة بمالية فعلية." />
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
                            فتح الملف
                          </Link>
                          <Link href={`/patients/${patientCase.patientId}?tab=report&invoice=1`} className="text-sm font-bold text-[var(--accent)]">
                            فتح الفاتورة
                          </Link>
                        </div>
                      </MobileListCard>
                    ))}
                  </div>
                )}
              </Card>
            </section>

            <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
              <Card title="مالية السجناء" description="تظهر منفصلة تمامًا عن مالية المرضى عند وجود بيانات.">
                {!summary.prisoners ? (
                  <EmptyState title="لا توجد بيانات سجون" description="لم يتم العثور على بيانات مالية مرتبطة بالسجناء حاليًا." />
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <MetricCard title="إجمالي الاعتماد" value={formatCurrency(summary.prisoners.approved)} compact />
                      <MetricCard title="إجمالي المصروف" value={formatCurrency(summary.prisoners.spent)} compact />
                      <MetricCard title="المتبقي" value={formatCurrency(summary.prisoners.remaining)} compact />
                    </div>
                    <div className="space-y-3">
                      {summary.prisoners.recent.map((prisoner) => (
                        <MobileListCard key={prisoner.id}>
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-black">{prisoner.name}</p>
                              <p className="mt-1 text-sm text-[var(--muted)]">ملف سجين مالي مستقل</p>
                            </div>
                            <div className="text-left text-sm">
                              <p>{formatCurrency(prisoner.approved)}</p>
                              <p className="text-[var(--muted)]">{formatCurrency(prisoner.spent)}</p>
                              <p className="text-[var(--accent-strong)]">{formatCurrency(prisoner.remaining)}</p>
                            </div>
                          </div>
                          <div className="mt-4">
                            <Link href={`/prisoners/${prisoner.id}`} className="text-sm font-bold text-[var(--accent-strong)]">
                              فتح السجل
                            </Link>
                          </div>
                        </MobileListCard>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              <Card title="المالية العامة" description="ملخص الإنفاق العام غير المرتبط مباشرة بملف مريض.">
                {!summary.general.hasData ? (
                  <EmptyState title="لا توجد بيانات عامة" description="لا توجد حركات مالية عامة كافية لعرض ملخص منفصل حاليًا." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-3">
                    <MetricCard title="الصرف المباشر من الصيدلية" value={formatCurrency(summary.general.pharmacyDirectSpent)} compact />
                    <MetricCard title="العلاج الخارجي" value={formatCurrency(summary.general.externalTreatmentSpent)} compact />
                    <MetricCard title="المستلزمات" value={formatCurrency(summary.general.suppliesSpent)} compact />
                  </div>
                )}
              </Card>
            </section>

            <Card title="آخر الحركات المالية" description="فلترة سريعة بين المرضى والصيدلية والخدمات والعام مع pagination واضح.">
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
                  الإجمالي: <span className="font-black text-[var(--text-primary)]">{transactionMeta.total}</span>
                  {" · "}
                  الصفحة: <span className="font-black text-[var(--text-primary)]">{transactionMeta.page}/{transactionMeta.totalPages}</span>
                </div>
              </div>

              {summary.recentTransactions.length === 0 ? (
                <EmptyState title="لا توجد حركات" description="لم يتم العثور على حركات مالية ضمن هذا الفلتر." />
              ) : (
                <>
                  <>
                    <div className="hidden lg:block">
                      <DataTable
                        columns={[
                          { key: "details", label: "التفاصيل", align: "right" },
                          { key: "account", label: "الحساب", align: "right" },
                          { key: "amount", label: "المبلغ", align: "right" },
                          { key: "actions", label: "الإجراءات", align: "right" },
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
                                <p className="font-black text-[var(--text-primary)]">{transaction.label || transaction.notes || "حركة مالية"}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">
                                  {transaction.patientName || "حركة عامة"} · {sectionLabel(transaction.section)}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                <p className="font-bold text-[var(--text-primary)]">{transaction.account.name}</p>
                                <p className="mt-1 text-xs text-[var(--muted)]">
                                  {transaction.account.code}
                                  {transaction.costCenter ? ` · ${transaction.costCenter.name}` : ""}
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
                                      {patientHref ? "فتح الملف" : "فتح السجل"}
                                    </Link>
                                    {patientHref ? (
                                      <Link href={`${patientHref}?tab=report&invoice=1`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                        فتح الفاتورة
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
                                <p className="font-black">{transaction.label || transaction.notes || "حركة مالية"}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">
                                  {transaction.patientName || "حركة عامة"} · {sectionLabel(transaction.section)}
                                </p>
                                <p className="mt-2 text-sm text-[var(--muted)]">
                                  {transaction.account.name} - {transaction.account.code}
                                  {transaction.costCenter ? ` · ${transaction.costCenter.name}` : ""}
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
                                  {patientHref ? "فتح الملف" : "فتح السجل"}
                                </Link>
                                {patientHref ? (
                                  <Link href={`${patientHref}?tab=report&invoice=1`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--surface-4)]">
                                    فتح الفاتورة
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
  if (normalized.includes("lab")) return "فحوصات";
  if (normalized.includes("radio")) return "أشعة";
  if (normalized.includes("medic")) return "أدوية";
  if (normalized.includes("surg")) return "عمليات";
  if (normalized.includes("emer")) return "طوارئ";
  if (normalized.includes("compan")) return "مرافق";
  if (normalized.includes("admin")) return "إداري";
  if (normalized.includes("trans")) return "نقل";
  return "مصروفات أخرى";
}

function sectionLabel(section: FinanceSummaryPayload["recentTransactions"][number]["section"]) {
  if (section === "patients") return "المرضى";
  if (section === "pharmacy") return "الصيدلية";
  if (section === "services") return "الخدمات";
  return "عام";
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
