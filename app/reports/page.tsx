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
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Legend } from "recharts";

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

const TEXT = {
  title: "\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631",
  subtitle: "\u0644\u0648\u062d\u0629\u0020\u062a\u0642\u0627\u0631\u064a\u0631\u0020\u0645\u0636\u063a\u0648\u0637\u0629\u0020\u0644\u0644\u0628\u062d\u062b\u0020\u0648\u0627\u0644\u0637\u0628\u0627\u0639\u0629\u0020\u0648\u0627\u0644\u062a\u0635\u062f\u064a\u0631\u002e",
  print: "\u0637\u0628\u0627\u0639\u0629",
  csv: "CSV",
  total: "\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a",
  search: "\u0628\u062d\u062b",
  reset: "\u0625\u0639\u0627\u062f\u0629\u0020\u062a\u0639\u064a\u064a\u0646",
  filters: "\u0641\u0644\u0627\u062a\u0631\u0020\u0627\u0644\u0628\u062d\u062b",
  query: "\u0627\u0644\u0643\u0644\u0645\u0629",
  section: "\u0627\u0644\u0642\u0633\u0645",
  type: "\u0627\u0644\u0646\u0648\u0639",
  from: "\u0645\u0646\u0020\u062a\u0627\u0631\u064a\u062e",
  to: "\u0625\u0644\u0649\u0020\u062a\u0627\u0631\u064a\u062e",
  period: "\u0627\u0644\u0645\u062f\u0629",
  all: "\u0627\u0644\u0643\u0644",
  patients: "\u0627\u0644\u0645\u0631\u0636\u0649",
  services: "\u0627\u0644\u062e\u062f\u0645\u0627\u062a",
  pharmacy: "\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629",
  finance: "\u0627\u0644\u0645\u0627\u0644\u064a\u0629",
  overview: "\u0646\u0638\u0631\u0629\u0020\u0639\u0627\u0645\u0629",
  searchTab: "\u0639\u0627\u0645",
  noPermission: "\u0644\u0627\u0020\u062a\u0645\u0644\u0643\u0020\u0635\u0644\u0627\u062d\u064a\u0629\u0020\u0639\u0631\u0636\u0020\u0647\u0630\u0627\u0020\u0627\u0644\u0642\u0633\u0645\u002e",
  loading: "\u062c\u0627\u0631\u064a\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0627\u0644\u062a\u0642\u0631\u064a\u0631\u002e\u002e\u002e",
  loadError: "\u062a\u0639\u0630\u0631\u0020\u062c\u0644\u0628\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e",
  totalResults: "\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0646\u062a\u0627\u0626\u062c",
  previous: "\u0627\u0644\u0633\u0627\u0628\u0642",
  next: "\u0627\u0644\u062a\u0627\u0644\u064a",
  emptySearch: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0646\u062a\u0627\u0626\u062c",
  emptySearchDescription: "\u063a\u064a\u0651\u0631\u0020\u0627\u0644\u0641\u0644\u0627\u062a\u0631\u0020\u0623\u0648\u0020\u0627\u0644\u0643\u0644\u0645\u0629\u0020\u0627\u0644\u0645\u0628\u062d\u0648\u062b\u0629\u002e",
  open: "\u0641\u062a\u062d",
  remaining: "\u0627\u0644\u0645\u062a\u0628\u0642\u064a",
  approved: "\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f",
  spent: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641",
  printId: "\u0631\u0642\u0645\u0020\u0627\u0644\u0637\u0628\u0627\u0639\u0629",
  printDate: "\u062a\u0627\u0631\u064a\u062e\u0020\u0627\u0644\u0637\u0628\u0627\u0639\u0629",
  signature: "\u0627\u0644\u062a\u0648\u0642\u064a\u0639",
  stamp: "\u0627\u0644\u062e\u062a\u0645",
  review: "\u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629",
} as const;

const periodOptions: Array<{ id: ReportPeriod; label: string }> = [
  { id: "today", label: "\u0627\u0644\u064a\u0648\u0645" },
  { id: "week", label: "\u0647\u0630\u0627\u0020\u0627\u0644\u0623\u0633\u0628\u0648\u0639" },
  { id: "month", label: "\u0647\u0630\u0627\u0020\u0627\u0644\u0634\u0647\u0631" },
  { id: "year", label: "\u0647\u0630\u0627\u0020\u0627\u0644\u0639\u0627\u0645" },
  { id: "custom", label: "\u0645\u062f\u0629\u0020\u0645\u062e\u0635\u0635\u0629" },
];

export default function ReportsPage() {
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<ReportTab>("overview");
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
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
  const canPrint = canExport;

  const visibleTabs = useMemo(() => {
    const tabs: Array<{ id: ReportTab; label: string; visible: boolean }> = [
      { id: "overview", label: TEXT.overview, visible: true },
      { id: "patients", label: TEXT.patients, visible: canViewPatients },
      { id: "services", label: TEXT.services, visible: canViewPatients },
      { id: "pharmacy", label: TEXT.pharmacy, visible: canViewPharmacy },
      { id: "finance", label: TEXT.finance, visible: canViewFinance },
      { id: "search", label: TEXT.searchTab, visible: canViewPatients },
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

  const handleSearch = () => void fetchSearch(1, searchQuery);

  useEffect(() => {
    if (activeTab !== "search") return;
    if (!debouncedSearchQuery && !searchType && !searchSection && !searchFrom && !searchTo) return;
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
    if (!canExport) return;
    const rows = buildCsvRows(activeTab, {
      overview: overview.data,
      patients: patients.data,
      services: services.data,
      pharmacy: pharmacy.data,
      finance: finance.data,
      search: search.data?.data ?? null,
    });
    if (rows.length === 0) return;
    downloadCsv(`reports-${activeTab}.csv`, rows);
  };

  return (
    <ProtectedPage section="reports">
      <div className="page-shell space-y-4" dir="rtl">
        <PrintHeader />

        <section className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">{TEXT.title}</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-2">{TEXT.subtitle}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            {canPrint ? (
              <button onClick={handlePrint} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-black">
                {TEXT.print}
              </button>
            ) : null}
            {canExport ? (
              <button onClick={handleExportCsv} className="rounded-[1rem] bg-[var(--accent)] px-4 py-2.5 text-xs font-black text-slate-950">
                {TEXT.csv}
              </button>
            ) : null}
          </div>
        </section>

        <section className="no-print space-y-3">
          <div className="flex gap-2 overflow-x-auto compact-chip-row pb-1">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black transition ${
                  activeTab === tab.id
                    ? "bg-[var(--accent)] text-slate-950"
                    : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black">{TEXT.filters}</h2>
              <div className="flex gap-2">
                <button onClick={handleSearch} className="rounded-[0.9rem] bg-[var(--accent)] px-3 py-2 text-[11px] font-black text-slate-950">
                  {TEXT.search}
                </button>
                <button onClick={handleReset} className="rounded-[0.9rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2 text-[11px] font-black">
                  {TEXT.reset}
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
              <Field label={TEXT.query}>
                <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={TEXT.search} className={fieldClass} />
              </Field>
              <Field label={TEXT.section}>
                <select value={searchSection} onChange={(event) => setSearchSection(event.target.value)} className={fieldClass}>
                  <option value="">{TEXT.all}</option>
                  <option value="patients">{TEXT.patients}</option>
                  <option value="pharmacy">{TEXT.pharmacy}</option>
                  <option value="finance">{TEXT.finance}</option>
                  <option value="services">{TEXT.services}</option>
                </select>
              </Field>
              <Field label={TEXT.type}>
                <input value={searchType} onChange={(event) => setSearchType(event.target.value)} placeholder={TEXT.type} className={fieldClass} />
              </Field>
              <Field label={TEXT.from}>
                <input type="date" value={searchFrom} onChange={(event) => setSearchFrom(event.target.value)} className={fieldClass} />
              </Field>
              <Field label={TEXT.to}>
                <input type="date" value={searchTo} onChange={(event) => setSearchTo(event.target.value)} className={fieldClass} />
              </Field>
              {activeTab !== "search" ? (
                <Field label={TEXT.period}>
                  <select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)} className={fieldClass}>
                    {periodOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>

            {activeTab !== "search" && period === "custom" ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Field label={TEXT.from}>
                  <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={fieldClass} />
                </Field>
                <Field label={TEXT.to}>
                  <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={fieldClass} />
                </Field>
              </div>
            ) : null}
          </section>
        </section>

        {activeTab === "overview" ? (
          <SectionState state={overview}>{overview.data ? <OverviewSection data={overview.data} /> : null}</SectionState>
        ) : null}
        {activeTab === "patients" ? (canViewPatients ? <SectionState state={patients}>{patients.data ? <PatientsSection data={patients.data} /> : null}</SectionState> : <PermissionState />) : null}
        {activeTab === "services" ? (canViewPatients ? <SectionState state={services}>{services.data ? <ServicesSection data={services.data} /> : null}</SectionState> : <PermissionState />) : null}
        {activeTab === "pharmacy" ? (canViewPharmacy ? <SectionState state={pharmacy}>{pharmacy.data ? <PharmacySection data={pharmacy.data} /> : null}</SectionState> : <PermissionState />) : null}
        {activeTab === "finance" ? (canViewFinance ? <SectionState state={finance}>{finance.data ? <FinanceSection data={finance.data} /> : null}</SectionState> : <PermissionState />) : null}
        {activeTab === "search" ? (
          canViewPatients ? (
            <SectionState state={search}>
              <section className="rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm text-[var(--text-soft)]">
                    {TEXT.totalResults}: <span className="font-black text-[var(--text-primary)]">{search.data?.meta?.total ?? 0}</span>
                  </p>
                  {search.data?.meta && search.data.meta.totalPages > 1 ? (
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={searchPage <= 1} onClick={() => void fetchSearch(searchPage - 1)} className="rounded-[0.85rem] border border-[var(--border-color)] px-3 py-1 text-[11px] disabled:opacity-50">
                        {TEXT.previous}
                      </button>
                      <span className="text-xs font-black">{searchPage} / {search.data.meta.totalPages}</span>
                      <button type="button" disabled={searchPage >= search.data.meta.totalPages} onClick={() => void fetchSearch(searchPage + 1)} className="rounded-[0.85rem] border border-[var(--border-color)] px-3 py-1 text-[11px] disabled:opacity-50">
                        {TEXT.next}
                      </button>
                    </div>
                  ) : null}
                </div>
                <SearchSection results={search.data?.data ?? []} />
              </section>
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
  if (state.loading) return <LoadingBlock label={TEXT.loading} />;
  if (state.error) return <div className="rounded-[1rem] border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{state.error}</div>;
  return <>{children}</>;
}

function PermissionState() {
  return <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">{TEXT.noPermission}</div>;
}

function OverviewSection({ data }: { data: OverviewData }) {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-8">
        <MetricCard title={TEXT.patients} value={data.overview.totalPatients} />
        <MetricCard title="\u0627\u0644\u062d\u0627\u0644\u0627\u062a" value={data.overview.totalCases} />
        <MetricCard title="\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0627\u062a" value={formatCurrency(data.overview.totalApprovals)} />
        <MetricCard title="\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a" value={formatCurrency(data.overview.totalExpenses)} />
        <MetricCard title={TEXT.remaining} value={formatCurrency(data.overview.totalRemaining)} />
        <MetricCard title={TEXT.services} value={data.overview.totalServices} />
        <MetricCard title="\u0639\u0644\u0627\u062c\u0020\u0645\u0635\u0631\u0648\u0641" value={data.overview.totalDispensedTreatments} />
        <MetricCard title="\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631" value={data.overview.totalDirectDispense} />
      </section>
      <div className="grid gap-3 lg:grid-cols-3">
        <PanelCard title="\u0627\u0644\u0645\u0631\u0636\u0649 - \u0627\u0644\u062d\u0627\u0644\u0629 \u0627\u0644\u0645\u0627\u0644\u064a\u0629">
          <div className="h-48 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: '\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0627\u062a', value: data.separation.patients.approvals },
                    { name: '\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a', value: data.separation.patients.expenses },
                  ]}
                  cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value"
                >
                  <Cell fill="#06b6d4" />
                  <Cell fill="#10b981" />
                </Pie>
                <RechartsTooltip 
                  formatter={(value: any) => formatCurrency(Number(value) || 0)}
                  contentStyle={{ backgroundColor: 'rgba(10, 21, 37, 0.95)', borderColor: 'rgba(6, 182, 212, 0.2)', borderRadius: '0.8rem', color: '#e2e8f0', fontSize: '11px' }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Legend wrapperStyle={{ color: '#8ea3bb', fontSize: '11px', fontFamily: 'var(--font-cairo)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </PanelCard>
        <PanelCard title={TEXT.pharmacy}>
          <div className="h-48 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: '\u0639\u0644\u0627\u062c \u0645\u0635\u0631\u0648\u0641', count: data.separation.pharmacy.dispensedTreatments },
                { name: '\u0635\u0631\u0641 \u0645\u0628\u0627\u0634\u0631', count: data.separation.pharmacy.directDispenseCount }
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(142, 163, 187, 0.1)" vertical={false} />
                <XAxis dataKey="name" stroke="#8ea3bb" fontSize={11} tickLine={false} axisLine={false} fontFamily="var(--font-cairo)" />
                <YAxis stroke="#8ea3bb" fontSize={11} tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(6, 182, 212, 0.05)' }}
                  contentStyle={{ backgroundColor: 'rgba(10, 21, 37, 0.95)', borderColor: 'rgba(6, 182, 212, 0.2)', borderRadius: '0.8rem', color: '#e2e8f0', fontSize: '11px', fontFamily: 'var(--font-cairo)' }}
                />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </PanelCard>
        <PanelCard title="\u0627\u0644\u0633\u062c\u0646\u0627\u0621">
          <SimpleList
            rows={[
              { label: "\u0627\u0644\u0648\u0636\u0639", value: data.separation.prisoners ? "\u0645\u062a\u0627\u062d" : "\u0636\u0645\u0646\u0020\u0627\u0644\u0646\u0638\u0631\u0629\u0020\u0627\u0644\u0639\u0627\u0645\u0629" },
              { label: "\u0627\u0644\u0639\u062f\u062f", value: String(data.separation.prisoners?.count ?? 0) },
            ]}
          />
        </PanelCard>
      </div>
    </div>
  );
}

function PatientsSection({ data }: { data: PatientsData }) {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-7">
        <MetricCard title={TEXT.patients} value={data.totals.patients} />
        <MetricCard title="\u0627\u0644\u062d\u0627\u0644\u0627\u062a" value={data.totals.cases} />
        <MetricCard title="\u0645\u0641\u062a\u0648\u062d\u0629" value={data.totals.openCases} />
        <MetricCard title="\u0645\u063a\u0644\u0642\u0629" value={data.totals.closedCases} />
        <MetricCard title="\u062a\u062d\u062a\u0020\u0627\u0644\u0639\u0644\u0627\u062c" value={data.totals.underTreatment} />
        <MetricCard title="\u0642\u0631\u064a\u0628\u0629\u0020\u0645\u0646\u0020\u0627\u0644\u062d\u062f" value={data.totals.nearLimit} />
        <MetricCard title="\u0645\u062a\u062c\u0627\u0648\u0632\u0629" value={data.totals.overLimit} />
      </section>
      <div className="grid gap-3 lg:grid-cols-4">
        <PanelCard title="\u062a\u0648\u0632\u064a\u0639 \u0627\u0644\u062d\u0627\u0644\u0627\u062a">
          <div className="h-48 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'مفتوحة', value: data.totals.openCases },
                    { name: 'تحت العلاج', value: data.totals.underTreatment },
                    { name: 'مغلقة', value: data.totals.closedCases },
                  ]}
                  cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value"
                >
                  <Cell fill="#06b6d4" />
                  <Cell fill="#10b981" />
                  <Cell fill="#64748b" />
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: 'rgba(10, 21, 37, 0.95)', borderColor: 'rgba(6, 182, 212, 0.2)', borderRadius: '0.8rem', color: '#e2e8f0', fontSize: '11px', fontFamily: 'var(--font-cairo)' }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Legend wrapperStyle={{ color: '#8ea3bb', fontSize: '11px', fontFamily: 'var(--font-cairo)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </PanelCard>
        <div className="lg:col-span-3 grid gap-3 lg:grid-cols-3">
          <CaseListCard title="\u0623\u0639\u0644\u0649\u0020\u062d\u0627\u0644\u0627\u062a\u0020\u062a\u0643\u0644\u0641\u0629" rows={data.topCostCases} />
          <CaseListCard title="\u062d\u0627\u0644\u0627\u062a\u0020\u0642\u0631\u064a\u0628\u0629\u0020\u0645\u0646\u0020\u0627\u0644\u062d\u062f" rows={data.nearLimitCases} />
          <CaseListCard title="\u062d\u0627\u0644\u0627\u062a\u0020\u0645\u062a\u062c\u0627\u0648\u0632\u0629" rows={data.overLimitCases} />
        </div>
      </div>
    </div>
  );
}

function ServicesSection({ data }: { data: ServicesData }) {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <MetricCard title={TEXT.services} value={data.totals.totalServices} />
        <MetricCard title={TEXT.total} value={formatCurrency(data.totals.totalCost)} />
        <MetricCard title="\u0645\u062a\u0648\u0633\u0637\u0020\u0627\u0644\u062a\u0643\u0644\u0641\u0629" value={formatCurrency(data.totals.averageCost)} />
      </section>
      <div className="grid gap-3 lg:grid-cols-2">
        <PanelCard title="\u0627\u0644\u0641\u0626\u0627\u062a">
          <div className="space-y-2">
            {data.categories.map((row) => (
              <ProgressRow key={row.category} label={translateCategory(row.category)} value={row.count} secondary={formatCurrency(row.totalCost)} max={Math.max(...data.categories.map((item) => item.count), 1)} />
            ))}
          </div>
        </PanelCard>
        <PanelCard title="\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u0020\u0627\u0644\u0623\u0639\u0644\u0649">
          <div className="space-y-2">
            {data.topServices.map((row) => (
              <MobileListCard
                key={row.serviceId}
                title={row.serviceName}
                subtitle={translateCategory(row.category)}
                meta={`${row.quantity} • ${formatCurrency(row.totalCost)}`}
                statusBadge={<span className="rounded-full bg-sky-500/10 px-2 py-1 text-[10px] font-black text-sky-300">{row.count}</span>}
              />
            ))}
          </div>
        </PanelCard>
      </div>
    </div>
  );
}

function PharmacySection({ data }: { data: PharmacyData }) {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
        <MetricCard title="\u0627\u0644\u0623\u062f\u0648\u064a\u0629" value={data.totals.totalMedicines} />
        <MetricCard title="\u0645\u0646\u062e\u0641\u0636\u0629\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646" value={data.totals.lowStockMedicines} />
        <MetricCard title="\u0642\u0631\u064a\u0628\u0629\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621" value={data.totals.nearExpiryMedicines} />
        <MetricCard title="\u0639\u0644\u0627\u062c\u0020\u0645\u0635\u0631\u0648\u0641" value={formatCurrency(data.totals.dispensedTreatmentCost)} />
        <MetricCard title="\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631" value={data.totals.directDispenseCount} />
        <MetricCard title="\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631" value={formatCurrency(data.totals.directDispenseTotal)} />
      </section>
      <div className="grid gap-3 lg:grid-cols-2">
        <PanelCard title="\u0623\u0643\u062b\u0631\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629\u0020\u0635\u0631\u0641\u064b\u0627">
          <div className="space-y-2">
            {data.topMedicines.map((row) => (
              <ProgressRow key={`${row.medicineId ?? row.medicineName}`} label={row.medicineName} value={row.quantity} secondary={formatCurrency(row.totalCost)} max={Math.max(...data.topMedicines.map((item) => item.quantity), 1)} />
            ))}
          </div>
        </PanelCard>
        <PanelCard title="\u0622\u062e\u0631\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646">
          <div className="space-y-2">
            {data.stockMovements.map((row) => (
              <MobileListCard
                key={row.id}
                title={row.medicineName}
                subtitle={row.reason || row.type}
                meta={`${row.quantity} • ${formatDate(row.createdAt)}`}
                primaryAction={
                  row.patientId ? (
                    <Link href={`/patients/${row.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">
                      {TEXT.open}
                    </Link>
                  ) : undefined
                }
              />
            ))}
          </div>
        </PanelCard>
      </div>
    </div>
  );
}

function FinanceSection({ data }: { data: FinanceData }) {
  return (
    <div className="space-y-3">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
        <MetricCard title="\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0627\u062a" value={formatCurrency(data.totals.totalApproved)} />
        <MetricCard title="\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a" value={formatCurrency(data.totals.totalSpent)} />
        <MetricCard title={TEXT.remaining} value={formatCurrency(data.totals.totalRemaining)} />
        <MetricCard title="\u0627\u0644\u0641\u0627\u0626\u0636" value={formatCurrency(data.totals.totalSurplus)} />
        <MetricCard title="\u0639\u062f\u062f\u0020\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0627\u062a" value={data.totals.approvalCount} />
        <MetricCard title="\u0639\u062f\u062f\u0020\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a" value={data.totals.expenseCount} />
      </section>
      <div className="grid gap-3 lg:grid-cols-3">
        <PanelCard title="\u0627\u0644\u062d\u0633\u0627\u0628\u0627\u062a">
          <div className="h-48 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.accountDistribution.slice(0, 5).map(r => ({ name: r.name, value: r.total }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(142, 163, 187, 0.1)" vertical={false} />
                <XAxis dataKey="name" stroke="#8ea3bb" fontSize={10} tickLine={false} axisLine={false} fontFamily="var(--font-cairo)" />
                <YAxis stroke="#8ea3bb" fontSize={10} tickLine={false} axisLine={false} width={80} />
                <RechartsTooltip 
                  formatter={(value: any) => formatCurrency(Number(value) || 0)}
                  cursor={{ fill: 'rgba(6, 182, 212, 0.05)' }}
                  contentStyle={{ backgroundColor: 'rgba(10, 21, 37, 0.95)', borderColor: 'rgba(6, 182, 212, 0.2)', borderRadius: '0.8rem', color: '#e2e8f0', fontSize: '11px', fontFamily: 'var(--font-cairo)' }}
                />
                <Bar dataKey="value" fill="#06b6d4" radius={[4, 4, 0, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-4">
            {data.accountDistribution.slice(0, 3).map((row) => (
              <ProgressRow key={row.accountId} label={`${row.name} - ${row.code}`} value={row.total} secondary={formatCurrency(row.total)} max={Math.max(...data.accountDistribution.map((item) => item.total), 1)} currencyScale />
            ))}
          </div>
        </PanelCard>
        <PanelCard title="\u0645\u0631\u0627\u0643\u0632\u0020\u0627\u0644\u062a\u0643\u0644\u0641\u0629">
          <div className="space-y-2">
            {data.costCenterDistribution.map((row) => (
              <ProgressRow key={row.costCenterId} label={`${row.name} - ${row.code}`} value={row.total} secondary={formatCurrency(row.total)} max={Math.max(...data.costCenterDistribution.map((item) => item.total), 1)} currencyScale />
            ))}
          </div>
        </PanelCard>
        <CaseListCard title="\u0623\u0639\u0644\u0649\u0020\u062d\u0627\u0644\u0627\u062a\u0020\u0625\u0646\u0641\u0627\u0642\u064b\u0627" rows={data.topCases.map((row) => ({ ...row, financialStatus: row.caseType }))} />
      </div>
      <PanelCard title="\u0622\u062e\u0631\u0020\u0627\u0644\u062d\u0631\u0643\u0627\u062a">
        <div className="space-y-2">
          {data.recentTransactions.map((row) => (
            <MobileListCard
              key={row.id}
              title={row.patientName || "\u062d\u0631\u0643\u0629\u0020\u0645\u0627\u0644\u064a\u0629"}
              subtitle={row.account.name}
              meta={`${row.costCenter?.name || "-"} • ${formatDate(row.date)}`}
              statusBadge={<span className="rounded-full bg-sky-500/10 px-2 py-1 text-[10px] font-black text-sky-300">{formatCurrency(row.amount)}</span>}
              primaryAction={
                row.patientId ? (
                  <Link href={`/patients/${row.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">
                    {TEXT.open}
                  </Link>
                ) : undefined
              }
            />
          ))}
        </div>
      </PanelCard>
    </div>
  );
}

function SearchSection({ results }: { results: SearchResult[] }) {
  if (!results.length) {
    return <EmptyState title={TEXT.emptySearch} description={TEXT.emptySearchDescription} />;
  }

  return (
    <div className="space-y-2">
      {results.map((row) => (
        <MobileListCard
          key={`${row.patientId}-${row.caseId}`}
          title={row.patientName}
          subtitle={row.diagnosis}
          meta={row.hospital || row.phone || "-"}
          statusBadge={<span className="rounded-full bg-emerald-500/12 px-2 py-1 text-[10px] font-black text-emerald-300">{formatCurrency(row.remaining)}</span>}
          primaryAction={
            <Link href={row.patientUrl} className="rounded-[0.85rem] bg-[var(--accent)] px-2.5 py-1 text-[10px] font-black text-slate-950">
              {TEXT.open}
            </Link>
          }
          details={
            <div className="grid gap-2 sm:grid-cols-3">
              <MiniStat title={TEXT.approved} value={formatCurrency(row.totalApproved)} />
              <MiniStat title={TEXT.spent} value={formatCurrency(row.totalSpent)} />
              <MiniStat title={TEXT.remaining} value={formatCurrency(row.remaining)} />
            </div>
          }
        />
      ))}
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

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[11px] font-bold text-[var(--text-muted)]">{label}</span>
      {children}
    </label>
  );
}

function MetricCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="rounded-[1.25rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]">
      <p className="compact-clamp-2 text-[10px] text-[var(--text-muted)]">{title}</p>
      <h3 className="mt-2 text-sm font-black sm:text-base">{value}</h3>
    </div>
  );
}

function MiniStat({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-3)] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{title}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function SimpleList({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2.5 text-sm">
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
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="compact-clamp-1 text-sm font-black">{label}</p>
        <p className="text-[11px] text-[var(--text-soft)]">{secondary}</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-3)]">
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${width}%` }} />
      </div>
      <p className="mt-2 text-[10px] text-[var(--text-muted)]">{currencyScale ? formatCurrency(value) : value}</p>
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
    <PanelCard title={title}>
      {rows.length === 0 ? (
        <EmptyState title={TEXT.emptySearch} description={TEXT.emptySearchDescription} />
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <MobileListCard
              key={row.id}
              title={row.patientName}
              subtitle={row.caseType}
              meta={row.hospital || row.financialStatus}
              statusBadge={<span className="rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-black text-amber-300">{formatCurrency(row.spentAmount)}</span>}
              primaryAction={
                <Link href={`/patients/${row.patientId}`} className="rounded-[0.85rem] bg-[var(--surface-3)] px-2.5 py-1 text-[10px] font-bold">
                  {TEXT.open}
                </Link>
              }
              details={
                <div className="grid gap-2 sm:grid-cols-3">
                  <MiniStat title={TEXT.approved} value={formatCurrency(row.approvedAmount)} />
                  <MiniStat title={TEXT.spent} value={formatCurrency(row.spentAmount)} />
                  <MiniStat title={TEXT.remaining} value={formatCurrency(row.remainingAmount)} />
                </div>
              }
            />
          ))}
        </div>
      )}
    </PanelCard>
  );
}

async function fetchSection<T>(url: string, signal?: AbortSignal): Promise<AsyncState<T>> {
  try {
    const response = await fetch(url, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal,
      headers: { Accept: "application/json; charset=utf-8" },
    });
    const payload = (await response.json()) as { data?: T; error?: string };
    if (!response.ok || payload.data === undefined) {
      return { data: null, loading: false, error: payload.error || TEXT.loadError };
    }
    return { data: payload.data, loading: false, error: "" };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return { data: null, loading: false, error: "" };
    return { data: null, loading: false, error: error instanceof Error ? error.message : TEXT.loadError };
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
    return [{
      total_patients: data.overview.overview.totalPatients,
      total_cases: data.overview.overview.totalCases,
      total_approvals: data.overview.overview.totalApprovals,
      total_expenses: data.overview.overview.totalExpenses,
      total_remaining: data.overview.overview.totalRemaining,
    }];
  }
  return [];
}

function downloadCsv(filename: string, rows: Array<Record<string, string | number>>) {
  const headers = Object.keys(rows[0]);
  const content = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((header) => `"${String(row[header] ?? "").replaceAll('"', '""')}"`)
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

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "\u0641\u062d\u0648\u0635\u0627\u062a";
  if (normalized.includes("radio")) return "\u0623\u0634\u0639\u0629";
  if (normalized.includes("medic")) return "\u0623\u062f\u0648\u064a\u0629";
  if (normalized.includes("surg")) return "\u0639\u0645\u0644\u064a\u0627\u062a";
  return category || "-";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", { style: "currency", currency: "YER", maximumFractionDigits: 0 }).format(value || 0);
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
    <div className="print-header print-only hidden flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {settings.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.logoUrl} alt={settings.organizationName} className="h-14 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          ) : null}
          <div>
            <h1 className="text-2xl font-black">{settings.organizationName}</h1>
            <p className="mt-1 text-sm font-bold text-[var(--accent)]">{settings.headerText}</p>
          </div>
        </div>
        <div className="text-left text-sm">
          <p><span className="text-[var(--text-muted)]">{TEXT.printId}:</span> {printId}</p>
          <p className="mt-1"><span className="text-[var(--text-muted)]">{TEXT.printDate}:</span> {printDate}</p>
        </div>
      </div>
    </div>
  );
}

function PrintFooter() {
  const { settings } = usePrintSettings();
  return (
    <div className="print-footer print-only hidden flex-col gap-4">
      <div className="flex items-center justify-between text-sm">
        <div className="text-center">
          <p className="mb-4 font-bold text-[var(--text-muted)]">{TEXT.signature}</p>
          {settings.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.signatureUrl} alt={TEXT.signature} className="mx-auto h-14 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          ) : (
            <p>___________________</p>
          )}
        </div>
        <div className="text-center">
          <p className="mb-4 font-bold text-[var(--text-muted)]">{TEXT.stamp}</p>
          {settings.stampUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.stampUrl} alt={TEXT.stamp} className="mx-auto h-14 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          ) : (
            <p>___________________</p>
          )}
        </div>
        <div className="text-center">
          <p className="mb-4 font-bold text-[var(--text-muted)]">{TEXT.review}</p>
          <p>___________________</p>
        </div>
      </div>
      {settings.contactPhone ? <p className="text-center text-xs text-[var(--text-muted)]">{settings.organizationName} • {settings.contactPhone}</p> : null}
    </div>
  );
}

const fieldClass =
  "w-full rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
