"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { usePrintSettings } from "@/hooks/use-print-settings";

type ReportTab = "overview" | "patients" | "services" | "pharmacy" | "finance" | "search";
type ReportPeriod = "today" | "week" | "month" | "year" | "custom";

type OverviewData = {
  period: { label: string };
  overview: {
    totalPatients: number;
    totalCases: number;
    totalApprovals: number;
    totalExpenses: number;
    totalRemaining: number;
    totalServices: number;
    totalDispensedTreatments: number;
    totalDirectDispense: number;
  };
  separation: {
    patients: { approvals: number; expenses: number };
    pharmacy: { dispensedTreatments: number; directDispenseTotal: number; directDispenseCount: number };
    prisoners: { count: number } | null;
  };
};

type PatientsData = {
  totals: {
    patients: number;
    cases: number;
    openCases: number;
    closedCases: number;
    underTreatment: number;
    nearLimit: number;
    overLimit: number;
  };
  topCostCases: Array<{
    id: number;
    patientId: number;
    patientName: string;
    caseType: string;
    hospital?: string | null;
    approvedAmount: number;
    spentAmount: number;
    remainingAmount: number;
    financialStatus: string;
  }>;
  nearLimitCases: Array<{
    id: number;
    patientId: number;
    patientName: string;
    caseType: string;
    approvedAmount: number;
    spentAmount: number;
    remainingAmount: number;
    financialStatus: string;
  }>;
  overLimitCases: Array<{
    id: number;
    patientId: number;
    patientName: string;
    caseType: string;
    approvedAmount: number;
    spentAmount: number;
    remainingAmount: number;
    financialStatus: string;
  }>;
};

type ServicesData = {
  totals: { totalServices: number; totalCost: number; averageCost: number };
  categories: Array<{ category: string; count: number; totalCost: number; averageCost: number }>;
  topServices: Array<{ serviceId: number; serviceName: string; category: string; count: number; quantity: number; totalCost: number }>;
};

type PharmacyData = {
  totals: {
    totalMedicines: number;
    lowStockMedicines: number;
    nearExpiryMedicines: number;
    directDispenseCount: number;
    directDispenseTotal: number;
    dispensedTreatmentCost: number;
  };
  topMedicines: Array<{ medicineId?: number | null; medicineName: string; quantity: number; totalCost: number; prescriptions: number }>;
  stockMovements: Array<{
    id: number;
    type: string;
    quantity: number;
    reason?: string | null;
    createdAt: string;
    medicineName: string;
    patientName?: string | null;
    patientId?: number | null;
  }>;
};

type FinanceData = {
  totals: {
    totalApproved: number;
    totalSpent: number;
    totalRemaining: number;
    totalSurplus: number;
    approvalCount: number;
    expenseCount: number;
  };
  accountDistribution: Array<{ accountId: number; code: string; name: string; total: number }>;
  costCenterDistribution: Array<{ costCenterId: number; code: string; name: string; total: number }>;
  topCases: Array<{ id: number; patientId: number; patientName: string; caseType: string; approvedAmount: number; spentAmount: number; remainingAmount: number }>;
  recentTransactions: Array<{ id: number; amount: number; date: string; notes: string; account: { code: string; name: string }; costCenter?: { code: string; name: string } | null; patientId?: number | null; patientName?: string | null }>;
};

type SearchResult = {
  caseId: number;
  patientId: number;
  patientName: string;
  phone?: string | null;
  hospital?: string | null;
  diagnosis: string;
  totalApproved: number;
  totalSpent: number;
  remaining: number;
  patientUrl: string;
};

type SearchResponse = {
  data: SearchResult[];
  meta: {
    total: number;
    page: number;
    take: number;
    totalPages: number;
  };
};

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string;
};

const defaultAsyncState = <T,>(): AsyncState<T> => ({
  data: null,
  loading: false,
  error: "",
});

const periodOptions: Array<{ id: ReportPeriod; label: string }> = [
  { id: "today", label: "�����" },
  { id: "week", label: "��� �������" },
  { id: "month", label: "��� �����" },
  { id: "year", label: "��� �����" },
  { id: "custom", label: "���� ����" },
];

export default function ReportsPage() {
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<ReportTab>("overview");
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  
  // Search Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [searchType, setSearchType] = useState("");
  const [searchSection, setSearchSection] = useState("");
  const [searchFrom, setSearchFrom] = useState("");
  const [searchTo, setSearchTo] = useState("");
  const [searchPage, setSearchPage] = useState(1);
  
  const [overview, setOverview] = useState(defaultAsyncState<OverviewData>());
  const [patients, setPatients] = useState(defaultAsyncState<PatientsData>());
  const [services, setServices] = useState(defaultAsyncState<ServicesData>());
  const [pharmacy, setPharmacy] = useState(defaultAsyncState<PharmacyData>());
  const [finance, setFinance] = useState(defaultAsyncState<FinanceData>());
  const [search, setSearch] = useState(defaultAsyncState<SearchResponse>());
  const sectionCacheRef = useRef(new Map<string, AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>>());
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");

  const canViewPatients = !!user && canUserPerform(user, "patients", "read");
  const canViewPharmacy = !!user && canUserPerform(user, "pharmacy", "read");
  const canViewFinance = !!user && canUserPerform(user, "finance", "read");
  const canExport = !!user && canUserPerform(user, "reports", "export");
  // Printing is a privileged action (same permission level as export)
  const canPrint = canExport;

  const visibleTabs = useMemo(() => {
    const tabs: Array<{ id: ReportTab; label: string; visible: boolean }> = [
      { id: "overview", label: "Overview", visible: true },
      { id: "patients", label: "Patients", visible: canViewPatients },
      { id: "services", label: "Services", visible: canViewPatients },
      { id: "pharmacy", label: "Pharmacy", visible: canViewPharmacy },
      { id: "finance", label: "Finance", visible: canViewFinance },
      { id: "search", label: "Search", visible: canViewPatients },
    ];
    return tabs.filter((tab) => tab.visible);
  }, [canViewFinance, canViewPatients, canViewPharmacy]);

  const periodQuery = useMemo(() => {
    const query = new URLSearchParams();
    query.set("period", period);
    if (period === "custom") {
      if (from) query.set("from", from);
      if (to) query.set("to", to);
    }
    return query.toString();
  }, [from, period, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      if (activeTab === "overview") {
        const cacheKey = `overview:${periodQuery}`;
        const cached = sectionCacheRef.current.get(cacheKey) as AsyncState<OverviewData> | undefined;
        if (cached) {
          setOverview(cached);
          return;
        }
        setOverview((current) => ({ ...current, loading: true, error: "" }));
        const result = await fetchSection<OverviewData>(`/api/reports/overview?${periodQuery}`, controller.signal);
        setOverview(result);
        if (!result.error && result.data) sectionCacheRef.current.set(cacheKey, result as AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>);
      }

      if (activeTab === "patients" && canViewPatients) {
        const cacheKey = `patients:${periodQuery}`;
        const cached = sectionCacheRef.current.get(cacheKey) as AsyncState<PatientsData> | undefined;
        if (cached) {
          setPatients(cached);
          return;
        }
        setPatients((current) => ({ ...current, loading: true, error: "" }));
        const result = await fetchSection<PatientsData>(`/api/reports/patients?${periodQuery}`, controller.signal);
        setPatients(result);
        if (!result.error && result.data) sectionCacheRef.current.set(cacheKey, result as AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>);
      }

      if (activeTab === "services" && canViewPatients) {
        const cacheKey = `services:${periodQuery}`;
        const cached = sectionCacheRef.current.get(cacheKey) as AsyncState<ServicesData> | undefined;
        if (cached) {
          setServices(cached);
          return;
        }
        setServices((current) => ({ ...current, loading: true, error: "" }));
        const result = await fetchSection<ServicesData>(`/api/reports/services?${periodQuery}`, controller.signal);
        setServices(result);
        if (!result.error && result.data) sectionCacheRef.current.set(cacheKey, result as AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>);
      }

      if (activeTab === "pharmacy" && canViewPharmacy) {
        const cacheKey = `pharmacy:${periodQuery}`;
        const cached = sectionCacheRef.current.get(cacheKey) as AsyncState<PharmacyData> | undefined;
        if (cached) {
          setPharmacy(cached);
          return;
        }
        setPharmacy((current) => ({ ...current, loading: true, error: "" }));
        const result = await fetchSection<PharmacyData>(`/api/reports/pharmacy?${periodQuery}`, controller.signal);
        setPharmacy(result);
        if (!result.error && result.data) sectionCacheRef.current.set(cacheKey, result as AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>);
      }

      if (activeTab === "finance" && canViewFinance) {
        const cacheKey = `finance:${periodQuery}`;
        const cached = sectionCacheRef.current.get(cacheKey) as AsyncState<FinanceData> | undefined;
        if (cached) {
          setFinance(cached);
          return;
        }
        setFinance((current) => ({ ...current, loading: true, error: "" }));
        const result = await fetchSection<FinanceData>(`/api/reports/finance?${periodQuery}`, controller.signal);
        setFinance(result);
        if (!result.error && result.data) sectionCacheRef.current.set(cacheKey, result as AsyncState<OverviewData | PatientsData | ServicesData | PharmacyData | FinanceData>);
      }
    };

    void load();
    return () => controller.abort();
  }, [activeTab, canViewFinance, canViewPatients, canViewPharmacy, periodQuery]);

  const fetchSearch = async (pageToFetch: number = 1, explicitQuery?: string) => {
    setSearch((current) => ({ ...current, loading: true, error: "" }));
    const params = new URLSearchParams();
    const normalizedQuery = (explicitQuery ?? debouncedSearchQuery).trim();
    if (normalizedQuery) params.set("q", normalizedQuery);
    if (searchType) params.set("type", searchType);
    if (searchSection) params.set("section", searchSection);
    if (searchFrom) params.set("dateFrom", searchFrom);
    if (searchTo) params.set("dateTo", searchTo);
    params.set("page", String(pageToFetch));
    params.set("take", "20");

    const result = await fetchSection<SearchResponse>(`/api/reports/search?${params.toString()}`);
    setSearch(result);
    setSearchPage(pageToFetch);
    setActiveTab("search");
  };

  const handleSearch = () => fetchSearch(1, searchQuery);

  useEffect(() => {
    if (activeTab !== "search") {
      return;
    }

    if (!debouncedSearchQuery && !searchType && !searchSection && !searchFrom && !searchTo) {
      return;
    }

    void fetchSearch(1);
  }, [activeTab, debouncedSearchQuery, searchFrom, searchSection, searchTo, searchType]);

  const handleReset = () => {
    setSearchQuery("");
    setSearchType("");
    setSearchSection("");
    setSearchFrom("");
    setSearchTo("");
    setSearchPage(1);
    setSearch(defaultAsyncState<SearchResponse>());
  };

  const handlePrint = () => {
    if (!canPrint) return;
    window.print();
  };

  const handleExportCsv = () => {
    if (!canExport) {
      return;
    }

    const rows = buildCsvRows(activeTab, {
      overview: overview.data,
      patients: patients.data,
      services: services.data,
      pharmacy: pharmacy.data,
      finance: finance.data,
      search: search.data?.data ?? null,
    });

    if (rows.length === 0) {
      return;
    }

    downloadCsv(`reports-${activeTab}.csv`, rows);
  };

  return (
    <ProtectedPage section="reports">
      <div className="page-shell space-y-3" dir="rtl">
        <PrintHeader />
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between no-print">
          <div>
            <h1 className="text-xl font-black md:text-3xl">������ ������</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">������ ������ ������� �� ������.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            {canPrint && (
              <button onClick={handlePrint} className="flex-1 lg:flex-none justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black active:scale-95">
                �����
              </button>
            )}
            {canExport && (
              <button onClick={handleExportCsv} className="flex-1 lg:flex-none justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 active:scale-95">
                ����� CSV
              </button>
            )}
          </div>
        </section>

        <section className="space-y-3 no-print">
          <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-[1rem] px-4 py-1.5 text-[10px] font-black transition ${
                  activeTab === tab.id
                    ? "bg-[var(--accent)] text-slate-950"
                    : "border border-[var(--border-color)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm">
            <summary className="flex cursor-pointer items-center justify-between p-3 marker:hidden">
              <span className="text-xs font-black">������ ������� ��������</span>
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </summary>
            <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3">
              <div className="grid gap-2 grid-cols-2 md:grid-cols-4 xl:grid-cols-6">
                <Field label="���">
                  <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="���..." className={fieldClass} />
                </Field>
                <Field label="�����">
                  <select value={searchSection} onChange={(event) => setSearchSection(event.target.value)} className={fieldClass}>
                    <option value="">����</option>
                    <option value="patients">����</option>
                    <option value="pharmacy">������</option>
                    <option value="finance">�����</option>
                    <option value="services">�����</option>
                  </select>
                </Field>
                <Field label="�����">
                  <input value={searchType} onChange={(event) => setSearchType(event.target.value)} placeholder="�����..." className={fieldClass} />
                </Field>
                <Field label="�� �����">
                  <input type="date" value={searchFrom} onChange={(event) => setSearchFrom(event.target.value)} className={fieldClass} />
                </Field>
                <Field label="��� �����">
                  <input type="date" value={searchTo} onChange={(event) => setSearchTo(event.target.value)} className={fieldClass} />
                </Field>
                <div className="flex gap-2 items-end col-span-2 md:col-span-1">
                  <button onClick={handleSearch} className="flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-black text-slate-950 active:scale-95">���</button>
                  <button onClick={handleReset} className="flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] py-2 text-xs font-black active:scale-95">�����</button>
                </div>
              </div>
            </div>
          </details>
          {activeTab !== "search" && (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              <Field label="������">
                <select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)} className={fieldClass}>
                  {periodOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </Field>
              {period === "custom" && (
                <>
                  <Field label="��"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={fieldClass} /></Field>
                  <Field label="���"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={fieldClass} /></Field>
                </>
              )}
            </div>
          )}
        </section>

        {activeTab === "overview" ? (
          <SectionState state={overview}>
            {overview.data ? <OverviewSection data={overview.data} /> : null}
          </SectionState>
        ) : null}

        {activeTab === "patients" ? (
          canViewPatients ? (
            <SectionState state={patients}>
              {patients.data ? <PatientsSection data={patients.data} /> : null}
            </SectionState>
          ) : (
            <PermissionState />
          )
        ) : null}

        {activeTab === "services" ? (
          canViewPatients ? (
            <SectionState state={services}>
              {services.data ? <ServicesSection data={services.data} /> : null}
            </SectionState>
          ) : (
            <PermissionState />
          )
        ) : null}

        {activeTab === "pharmacy" ? (
          canViewPharmacy ? (
            <SectionState state={pharmacy}>
              {pharmacy.data ? <PharmacySection data={pharmacy.data} /> : null}
            </SectionState>
          ) : (
            <PermissionState />
          )
        ) : null}

        {activeTab === "finance" ? (
          canViewFinance ? (
            <SectionState state={finance}>
              {finance.data ? <FinanceSection data={finance.data} /> : null}
            </SectionState>
          ) : (
            <PermissionState />
          )
        ) : null}

        {activeTab === "search" ? (
          canViewPatients ? (
            <SectionState state={search}>
              <div className="flex items-center justify-between rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-4">
                <p className="text-sm text-[var(--muted)]">
                  ������ �������: <span className="font-black text-[var(--text-primary)]">{search.data?.meta?.total ?? 0}</span>
                </p>
                {search.data?.meta && search.data.meta.totalPages > 1 && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={searchPage <= 1}
                      onClick={() => fetchSearch(searchPage - 1)}
                      className="rounded-lg border border-[var(--border-color)] px-3 py-1 text-sm disabled:opacity-50 hover:bg-[var(--surface)] transition"
                    >
                      ������
                    </button>
                    <span className="text-sm font-bold">{searchPage} / {search.data.meta.totalPages}</span>
                    <button
                      type="button"
                      disabled={searchPage >= search.data.meta.totalPages}
                      onClick={() => fetchSearch(searchPage + 1)}
                      className="rounded-lg border border-[var(--border-color)] px-3 py-1 text-sm disabled:opacity-50 hover:bg-[var(--surface)] transition"
                    >
                      ������
                    </button>
                  </div>
                )}
              </div>
              <SearchSection results={search.data?.data ?? []} />
            </SectionState>
          ) : (
            <PermissionState />
          )
        ) : null}
        
        <PrintFooter />
      </div>
    </ProtectedPage>
  );
}

function SectionState<T>({ state, children }: { state: AsyncState<T>; children: ReactNode }) {
  if (state.loading) {
    return <LoadingBlock label="���� ����� �������..." />;
  }

  if (state.error) {
    return <div className="rounded-[1.4rem] border border-red-500/25 bg-red-500/10 px-5 py-4 text-sm text-red-200">{state.error}</div>;
  }

  return <>{children}</>;
}

function PermissionState() {
  return (
    <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-4 text-sm text-[var(--muted)]">
      ��� ���� ������ ���� ��� �����.
    </div>
  );
}

function OverviewSection({ data }: { data: OverviewData }) {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
        <MetricCard title="������ ������" value={data.overview.totalPatients} />
        <MetricCard title="������� ��������" value={data.overview.totalCases} />
        <MetricCard title="������ ����������" value={formatCurrency(data.overview.totalApprovals)} />
        <MetricCard title="������ ���������" value={formatCurrency(data.overview.totalExpenses)} />
        <MetricCard title="������ �������" value={formatCurrency(data.overview.totalRemaining)} />
        <MetricCard title="������ �������" value={data.overview.totalServices} />
        <MetricCard title="�������� ��������" value={data.overview.totalDispensedTreatments} />
      </section>
      <section className="grid gap-5 xl:grid-cols-3">
        <Card title="������ ������" description="��� ����� ���� ������� ������ ������� ���.">
          <SimpleList
            rows={[
              { label: "������ ����������", value: formatCurrency(data.separation.patients.approvals) },
              { label: "������ ���������", value: formatCurrency(data.separation.patients.expenses) },
            ]}
          />
        </Card>
        <Card title="������ ��������" description="��� ����� �������� ������ �������.">
          <SimpleList
            rows={[
              { label: "�������� ��������", value: String(data.separation.pharmacy.dispensedTreatments) },
              { label: "������ ����� �������", value: formatCurrency(data.separation.pharmacy.directDispenseTotal) },
              { label: "��� ����� �������", value: String(data.separation.pharmacy.directDispenseCount) },
            ]}
          />
        </Card>
        <Card title="������ ������" description="������� ������ ������� ��� ��� ���� ������.">
          <SimpleList
            rows={[
              { label: "������", value: "�����" },
              { label: "��������", value: "�����" },
              { label: "�������", value: data.separation.prisoners ? "�������" : "�� ���� ������" },
            ]}
          />
        </Card>
      </section>
    </div>
  );
}

function PatientsSection({ data }: { data: PatientsData }) {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
        <MetricCard title="��� ������" value={data.totals.patients} />
        <MetricCard title="��� �������" value={data.totals.cases} />
        <MetricCard title="������� ��������" value={data.totals.openCases} />
        <MetricCard title="������� ��������" value={data.totals.closedCases} />
        <MetricCard title="��� ������" value={data.totals.underTreatment} />
        <MetricCard title="����� ��� ������ ��������" value={data.totals.nearLimit} />
        <MetricCard title="������ �����" value={data.totals.overLimit} />
      </section>
      <section className="grid gap-5 xl:grid-cols-3">
        <CaseListCard title="���� ������� �����" rows={data.topCostCases} />
        <CaseListCard title="����� ����� ��� ������ ��������" rows={data.nearLimitCases} />
        <CaseListCard title="����� ������ �����" rows={data.overLimitCases} />
      </section>
    </div>
  );
}

function ServicesSection({ data }: { data: ServicesData }) {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard title="��� �������" value={data.totals.totalServices} />
        <MetricCard title="������ �������" value={formatCurrency(data.totals.totalCost)} />
        <MetricCard title="����� ����� ������" value={formatCurrency(data.totals.averageCost)} />
      </section>
      <section className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Card title="������� ��� �������" description="��� ������� �������� ��� �� ����� ���.">
          <div className="space-y-3">
            {data.categories.map((row) => (
              <ProgressRow key={row.category} label={row.category} value={row.count} secondary={formatCurrency(row.totalCost)} max={Math.max(...data.categories.map((item) => item.count), 1)} />
            ))}
          </div>
        </Card>
        <Card title="���� ������� ���������" description="���� ������� ������� ������ ���� ������ �������.">
          <div className="space-y-3">
            {data.topServices.map((row) => (
              <div key={row.serviceId} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-black">{row.serviceName}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{row.category}</p>
                  </div>
                  <div className="text-left text-sm">
                    <p>{row.quantity}</p>
                    <p className="text-[var(--muted)]">{formatCurrency(row.totalCost)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}

function PharmacySection({ data }: { data: PharmacyData }) {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <MetricCard title="������ �������" value={data.totals.totalMedicines} />
        <MetricCard title="������ �������" value={data.totals.lowStockMedicines} />
        <MetricCard title="��� ��������" value={data.totals.nearExpiryMedicines} />
        <MetricCard title="����� ������" value={formatCurrency(data.totals.dispensedTreatmentCost)} />
        <MetricCard title="����� �������" value={data.totals.directDispenseCount} />
        <MetricCard title="������ ����� �������" value={formatCurrency(data.totals.directDispenseTotal)} />
      </section>
      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card title="���� ������� �����" description="������� ������ ����� ���� ������ �������.">
          <div className="space-y-3">
            {data.topMedicines.map((row) => (
              <ProgressRow key={`${row.medicineId ?? row.medicineName}`} label={row.medicineName} value={row.quantity} secondary={formatCurrency(row.totalCost)} max={Math.max(...data.topMedicines.map((item) => item.quantity), 1)} />
            ))}
          </div>
        </Card>
        <Card title="���� �������" description="��� ������� �������� ��������� ���� ������ �������.">
          <div className="space-y-3">
            {data.stockMovements.map((row) => (
              <div key={row.id} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-black">{row.medicineName}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{row.reason || row.type}</p>
                    {row.patientId ? (
                      <Link href={`/patients/${row.patientId}`} className="mt-2 inline-block text-sm font-bold text-[var(--accent-strong)]">
                        {row.patientName || "��� ��� ������"}
                      </Link>
                    ) : null}
                  </div>
                  <div className="text-left text-sm">
                    <p>{row.type}</p>
                    <p className="text-[var(--muted)]">{row.quantity}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}

function FinanceSection({ data }: { data: FinanceData }) {
  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <MetricCard title="������ ����������" value={formatCurrency(data.totals.totalApproved)} />
        <MetricCard title="������ ���������" value={formatCurrency(data.totals.totalSpent)} />
        <MetricCard title="�������" value={formatCurrency(data.totals.totalRemaining)} />
        <MetricCard title="������" value={formatCurrency(data.totals.totalSurplus)} />
        <MetricCard title="��� ����������" value={data.totals.approvalCount} />
        <MetricCard title="��� ���������" value={data.totals.expenseCount} />
      </section>
      <section className="grid gap-5 xl:grid-cols-3">
        <Card title="����� ��������� ��� ������" description="������� ����� ��� �������� ��������� ��������.">
          <div className="space-y-3">
            {data.accountDistribution.map((row) => (
              <ProgressRow key={row.accountId} label={`${row.name} - ${row.code}`} value={row.total} secondary={formatCurrency(row.total)} max={Math.max(...data.accountDistribution.map((item) => item.total), 1)} currencyScale />
            ))}
          </div>
        </Card>
        <Card title="����� ��������� ��� ���� �������" description="��� ���� �� ����� ������� ��� ��� ����.">
          <div className="space-y-3">
            {data.costCenterDistribution.map((row) => (
              <ProgressRow key={row.costCenterId} label={`${row.name} - ${row.code}`} value={row.total} secondary={formatCurrency(row.total)} max={Math.max(...data.costCenterDistribution.map((item) => item.total), 1)} currencyScale />
            ))}
          </div>
        </Card>
        <CaseListCard title="���� 10 ����� ������ �����" rows={data.topCases.map((row) => ({ ...row, financialStatus: row.caseType }))} />
      </section>
      <Card title="��� ������� �������" description="���� ������� ������� �������� ������ ������ ���.">
        <div className="space-y-3">
          {data.recentTransactions.map((row) => (
            <div key={row.id} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black">{row.patientName || "���� �����"}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.account.name} - {row.account.code}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.costCenter?.name || "���� ���� �����"}</p>
                  {row.patientId ? (
                    <Link href={`/patients/${row.patientId}`} className="mt-2 inline-block text-sm font-bold text-[var(--accent-strong)]">
                      ��� ��� ������
                    </Link>
                  ) : null}
                </div>
                <div className="text-left text-sm">
                  <p>{formatCurrency(row.amount)}</p>
                  <p className="text-[var(--muted)]">{formatDate(row.date)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function SearchSection({ results }: { results: SearchResult[] }) {
  if (!results.length) {
    return <EmptyState title="�� ���� �����" description="���� ����� ���� ������ �� ������ �� �������� �� ������� �� ������ �� ������." />;
  }

  return (
    <Card title="����� �����" description="����� ������ �� ����� ������ ��������.">
      <div className="hidden space-y-3 lg:block">
        {results.map((row) => (
          <Link key={`${row.patientId}-${row.caseId}`} href={row.patientUrl} className="block rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 transition-all hover:bg-[var(--surface)] hover:border-[var(--accent)]/50 hover:shadow-lg hover:shadow-[var(--accent)]/5">
            <div className="grid gap-3 xl:grid-cols-[1.1fr_0.9fr]">
              <div>
                <p className="font-black">{row.patientName}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{row.diagnosis}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{row.hospital || row.phone || "-"}</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <MiniStat title="��������" value={formatCurrency(row.totalApproved)} />
                <MiniStat title="�������" value={formatCurrency(row.totalSpent)} />
                <MiniStat title="�������" value={formatCurrency(row.remaining)} />
              </div>
            </div>
          </Link>
        ))}
      </div>
      <div className="space-y-3 lg:hidden">
        {results.map((row) => (
          <MobileListCard
            key={`${row.patientId}-${row.caseId}`}
            title={row.patientName}
            subtitle={row.diagnosis}
            meta={row.hospital || row.phone || "-"}
            statusBadge={<span className="rounded-full bg-emerald-500/12 px-2 py-1 text-[10px] font-black text-emerald-300">{formatCurrency(row.remaining)}</span>}
            primaryAction={
              <Link href={row.patientUrl} className="rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-black text-slate-950">
                ���
              </Link>
            }
            details={
              <div className="grid gap-2 sm:grid-cols-3">
                <MiniStat title="��������" value={formatCurrency(row.totalApproved)} />
                <MiniStat title="�������" value={formatCurrency(row.totalSpent)} />
                <MiniStat title="�������" value={formatCurrency(row.remaining)} />
              </div>
            }
          />
        ))}
      </div>
    </Card>
  );
}

function Card({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="glass-panel p-4 sm:p-5 lg:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-black sm:text-2xl">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

function MetricCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="glass-panel p-3.5 sm:p-4">
      <p className="text-[11px] text-[var(--muted)] compact-clamp-2">{title}</p>
      <h3 className="mt-2 text-base font-black sm:text-xl">{value}</h3>
    </div>
  );
}

function MiniStat({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface)] p-3">
      <p className="text-[11px] text-[var(--muted)]">{title}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function SimpleList({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm">
          <span>{row.label}</span>
          <span className="font-black">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

function ProgressRow({
  label,
  value,
  secondary,
  max,
  currencyScale = false,
}: {
  label: string;
  value: number;
  secondary: string;
  max: number;
  currencyScale?: boolean;
}) {
  const width = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-black">{label}</p>
        <p className="text-sm">{secondary}</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${width}%` }} />
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">{currencyScale ? formatCurrency(value) : value}</p>
    </div>
  );
}

function CaseListCard({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ id: number; patientId: number; patientName: string; caseType: string; approvedAmount: number; spentAmount: number; remainingAmount: number; financialStatus: string; hospital?: string | null }>;
}) {
  return (
    <Card title={title} description="������ ���� ������ ������ ������ �����.">
      {rows.length === 0 ? (
        <EmptyState title="�� ���� �����" description="�� ���� ����� ������ ���� ����� ���� ������ �������." />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Link key={row.id} href={`/patients/${row.patientId}`} className="block rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 transition-all hover:bg-[var(--surface)] hover:border-[var(--accent)]/50 hover:shadow-lg hover:shadow-[var(--accent)]/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black transition-colors">{row.patientName}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.caseType}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.hospital || row.financialStatus}</p>
                </div>
                <div className="text-left text-sm">
                  <p className="font-bold">{formatCurrency(row.spentAmount)}</p>
                  <p className="text-[var(--muted)]">{formatCurrency(row.remainingAmount)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

async function fetchSection<T>(url: string, signal?: AbortSignal): Promise<AsyncState<T>> {
  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal,
      headers: {
        Accept: "application/json; charset=utf-8",
      },
    });

    const payload = (await response.json()) as { data?: T; error?: string };
    if (!response.ok || payload.data === undefined) {
      return {
        data: null,
        loading: false,
        error: payload.error || "���� ����� ��������.",
      };
    }

    return {
      data: payload.data,
      loading: false,
      error: "",
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { data: null, loading: false, error: "" };
    }

    return {
      data: null,
      loading: false,
      error: error instanceof Error ? error.message : "���� ����� ��������.",
    };
  }
}

function buildCsvRows(
  activeTab: ReportTab,
  data: {
    overview: OverviewData | null;
    patients: PatientsData | null;
    services: ServicesData | null;
    pharmacy: PharmacyData | null;
    finance: FinanceData | null;
    search: SearchResult[] | null;
  },
) {
  if (activeTab === "patients" && data.patients) {
    return data.patients.topCostCases.map((row) => ({
      patient_name: row.patientName,
      case_type: row.caseType,
      approved_amount: row.approvedAmount,
      spent_amount: row.spentAmount,
      remaining_amount: row.remainingAmount,
      financial_status: row.financialStatus,
    }));
  }

  if (activeTab === "services" && data.services) {
    return data.services.topServices.map((row) => ({
      service_name: row.serviceName,
      category: row.category,
      quantity: row.quantity,
      total_cost: row.totalCost,
    }));
  }

  if (activeTab === "pharmacy" && data.pharmacy) {
    return data.pharmacy.topMedicines.map((row) => ({
      medicine_name: row.medicineName,
      quantity: row.quantity,
      total_cost: row.totalCost,
      prescriptions: row.prescriptions,
    }));
  }

  if (activeTab === "finance" && data.finance) {
    return data.finance.recentTransactions.map((row) => ({
      patient_name: row.patientName || "",
      amount: row.amount,
      account: `${row.account.name} - ${row.account.code}`,
      cost_center: row.costCenter?.name || "",
      date: row.date,
    }));
  }

  if (activeTab === "search" && data.search) {
    return data.search.map((row) => ({
      patient_name: row.patientName,
      diagnosis: row.diagnosis,
      total_approved: row.totalApproved,
      total_spent: row.totalSpent,
      remaining: row.remaining,
    }));
  }

  if (activeTab === "overview" && data.overview) {
    return [
      {
        total_patients: data.overview.overview.totalPatients,
        total_cases: data.overview.overview.totalCases,
        total_approvals: data.overview.overview.totalApprovals,
        total_expenses: data.overview.overview.totalExpenses,
        total_remaining: data.overview.overview.totalRemaining,
      },
    ];
  }

  return [];
}

function downloadCsv(filename: string, rows: Array<Record<string, string | number>>) {
  const headers = Object.keys(rows[0]);
  const content = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((header) => {
          const value = String(row[header] ?? "");
          return `"${value.replaceAll('"', '""')}"`;
        })
        .join(","),
    ),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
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

function PrintHeader() {
  const { settings } = usePrintSettings();

  const printId = useMemo(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    const prefix = settings.reportPrefix || "REP";
    return `${prefix}-${yyyy}${mm}${dd}-${hh}${min}${ss}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const printDate = useMemo(() => formatDate(new Date().toISOString()), []);

  return (
    <div className="hidden print-only print-header flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {settings.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.logoUrl}
              alt={settings.organizationName}
              className="h-14 w-auto object-contain"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          ) : null}
          <div>
            <h1 className="text-2xl font-black">{settings.organizationName}</h1>
            <p className="mt-1 text-sm text-[var(--accent)] font-bold">{settings.headerText}</p>
          </div>
        </div>
        <div className="text-left text-sm">
          <p><span className="text-[var(--muted)]">��� ������:</span> {printId}</p>
          <p className="mt-1"><span className="text-[var(--muted)]">����� �������:</span> {printDate}</p>
        </div>
      </div>
    </div>
  );
}

function PrintFooter() {
  const { settings } = usePrintSettings();

  return (
    <div className="hidden print-only print-footer flex-col gap-4">
      <div className="flex items-center justify-between text-sm">
        <div className="text-center">
          <p className="font-bold text-[var(--muted)] mb-4">����� �������</p>
          {settings.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.signatureUrl}
              alt="�����"
              className="h-14 w-auto object-contain mx-auto"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <p>___________________</p>
          )}
        </div>
        <div className="text-center">
          <p className="font-bold text-[var(--muted)] mb-4">����� ������</p>
          {settings.stampUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.stampUrl}
              alt="���"
              className="h-14 w-auto object-contain mx-auto"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <p>___________________</p>
          )}
        </div>
        <div className="text-center">
          <p className="font-bold text-[var(--muted)] mb-4">����� �������</p>
          <p>___________________</p>
        </div>
      </div>
      {settings.contactPhone ? (
        <p className="text-center text-xs text-[var(--muted)]">{settings.organizationName} � {settings.contactPhone}</p>
      ) : null}
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
