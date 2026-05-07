"use client";

import { useMemo, useState } from "react";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import ExportActions from "@/components/shared/export-actions";
import PaginationControls from "@/components/shared/pagination-controls";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import {
  useCasesData,
  useEmployeeAllowancesData,
  useFoodBasketDistributionsData,
  usePharmacyData,
  usePrisonersData,
  useSuppliesData,
} from "@/hooks/use-system-data";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";

type FinanceRow = {
  id: string;
  section: "patients" | "prisoners" | "general";
  module: string;
  name: string;
  approved: number;
  used: number;
  remaining: number;
  notes: string;
};

export default function FinancePage() {
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: pharmacy, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const { records: allowances, isReady: allowancesReady } = useEmployeeAllowancesData();
  const { records: foodDistributions, isReady: foodReady } = useFoodBasketDistributionsData();
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState<"all" | "patients" | "prisoners" | "general">("all");
  const debouncedSearch = useDebouncedValue(search);

  const isReady =
    casesReady &&
    prisonersReady &&
    pharmacyReady &&
    suppliesReady &&
    allowancesReady &&
    foodReady;

  const financeRows = useMemo<FinanceRow[]>(() => {
    const patientRows = cases.map((item) => ({
      id: `case-${item.id}`,
      section: "patients" as const,
      module: "الحالات الطبية",
      name: item.name,
      approved: item.approvedAmount,
      used: item.usedAmount,
      remaining: Math.max(item.approvedAmount - item.usedAmount, 0),
      notes: item.approvedType,
    }));

    const prisonerRows = prisoners.map((item) => ({
      id: `prisoner-${item.id}`,
      section: "prisoners" as const,
      module: "مالية السجناء",
      name: item.name,
      approved: item.approvedAmount,
      used: item.usedAmount,
      remaining: item.approvedType.includes("مفتوح")
        ? 0
        : Math.max(item.approvedAmount - item.usedAmount, 0),
      notes: item.approvedType,
    }));

    const pharmacyRows = pharmacy.map((item) => ({
      id: `pharmacy-${item.id}`,
      section: "general" as const,
      module: "الصيدلية",
      name: `${item.patientName} - ${item.medicineName}`,
      approved: 0,
      used: item.price,
      remaining: 0,
      notes: item.sourceType === "inside" ? "صرف مرتبط بحالة" : "صرف مباشر",
    }));

    const suppliesRows = supplies.map((item) => ({
      id: `supply-${item.id}`,
      section: "general" as const,
      module: "المستلزمات الطبية",
      name: `${item.patientName} - ${item.supplyName}`,
      approved: 0,
      used: item.price,
      remaining: 0,
      notes: item.supplyType,
    }));

    const allowanceRows = allowances.map((item) => ({
      id: `allowance-${item.id}`,
      section: "general" as const,
      module: "اعتمادات الموظفين",
      name: item.employeeName || `موظف #${item.employeeId}`,
      approved: item.amount,
      used: item.amount,
      remaining: 0,
      notes: `${item.allowanceType} - ${item.reason}`,
    }));

    const foodRows = foodDistributions.map((item) => ({
      id: `food-${item.id}`,
      section: "general" as const,
      module: "السلال الغذائية",
      name: item.beneficiaryName || "مستفيد",
      approved: 0,
      used: item.totalCost,
      remaining: 0,
      notes: item.basketName || "سلة غذائية",
    }));

    return [
      ...patientRows,
      ...prisonerRows,
      ...pharmacyRows,
      ...suppliesRows,
      ...allowanceRows,
      ...foodRows,
    ];
  }, [allowances, cases, foodDistributions, pharmacy, prisoners, supplies]);

  const filteredRows = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();

    return financeRows.filter((row) => {
      const matchesSection = sectionFilter === "all" || row.section === sectionFilter;
      const matchesSearch =
        !query ||
        `${row.module} ${row.name} ${row.notes}`.toLowerCase().includes(query);

      return matchesSection && matchesSearch;
    });
  }, [debouncedSearch, financeRows, sectionFilter]);

  const financePagination = usePagination(filteredRows, 12);

  const totals = useMemo(() => {
    const bySection = (section: FinanceRow["section"]) =>
      financeRows.filter((row) => row.section === section);

    const sumBy = (rows: FinanceRow[], key: keyof Pick<FinanceRow, "approved" | "used" | "remaining">) =>
      rows.reduce((sum, row) => sum + row[key], 0);

    const patientRows = bySection("patients");
    const prisonerRows = bySection("prisoners");
    const generalRows = bySection("general");

    return {
      patientsApproved: sumBy(patientRows, "approved"),
      patientsUsed: sumBy(patientRows, "used"),
      patientsRemaining: sumBy(patientRows, "remaining"),
      prisonersApproved: sumBy(prisonerRows, "approved"),
      prisonersUsed: sumBy(prisonerRows, "used"),
      prisonersRemaining: sumBy(prisonerRows, "remaining"),
      generalUsed: sumBy(generalRows, "used"),
      grandApproved: sumBy(financeRows, "approved"),
      grandUsed: sumBy(financeRows, "used"),
      grandRemaining: sumBy(financeRows, "remaining"),
    };
  }, [financeRows]);

  const exportRows = filteredRows.map((row) => ({
    القسم: row.section === "patients" ? "المرضى" : row.section === "prisoners" ? "السجناء" : "عام",
    الوحدة: row.module,
    الاسم: row.name,
    الاعتماد: formatCurrency(row.approved),
    المصروف: formatCurrency(row.used),
    المتبقي: formatCurrency(row.remaining),
    ملاحظات: row.notes,
  }));

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("finance-separated-report.xlsx", [
      {
        name: "الملخص",
        rows: [
          {
            "اعتماد المرضى": formatCurrency(totals.patientsApproved),
            "مصروف المرضى": formatCurrency(totals.patientsUsed),
            "متبقي المرضى": formatCurrency(totals.patientsRemaining),
            "اعتماد السجناء": formatCurrency(totals.prisonersApproved),
            "مصروف السجناء": formatCurrency(totals.prisonersUsed),
            "متبقي السجناء": formatCurrency(totals.prisonersRemaining),
            "مصروف عام": formatCurrency(totals.generalUsed),
          },
        ],
      },
      {
        name: "التفاصيل",
        rows: exportRows,
      },
    ]);
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "التقرير المالي المفصول",
      fileName: "finance-separated-report",
      filtersLabel: search ? `بحث: ${search}` : "كل السجلات",
      stats: [
        { label: "اعتماد المرضى", value: formatCurrency(totals.patientsApproved) },
        { label: "مصروف المرضى", value: formatCurrency(totals.patientsUsed) },
        { label: "اعتماد السجناء", value: formatCurrency(totals.prisonersApproved) },
        { label: "مصروف السجناء", value: formatCurrency(totals.prisonersUsed) },
        { label: "المصروف العام", value: formatCurrency(totals.generalUsed) },
      ],
      columns: [
        { key: "القسم", label: "القسم" },
        { key: "الوحدة", label: "الوحدة" },
        { key: "الاسم", label: "الاسم" },
        { key: "الاعتماد", label: "الاعتماد" },
        { key: "المصروف", label: "المصروف" },
        { key: "المتبقي", label: "المتبقي" },
        { key: "ملاحظات", label: "ملاحظات" },
      ],
      rows: exportRows,
      note: "تم فصل مالية المرضى عن مالية السجناء، مع إبقاء المصروفات العامة في قسم مستقل.",
    });
  };

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">الإدارة المالية</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">مالية مفصولة حسب الوحدات</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            هذه الصفحة تفصل بين مالية المرضى ومالية السجناء والمصروفات العامة، ثم تعرض
            التقرير العام دون خلط غير واضح.
          </p>
        </section>

        <section className="grid gap-4 xl:grid-cols-3">
          <MetricCard title="اعتماد المرضى" value={formatCurrency(totals.patientsApproved)} />
          <MetricCard title="مصروف المرضى" value={formatCurrency(totals.patientsUsed)} />
          <MetricCard title="متبقي المرضى" value={formatCurrency(totals.patientsRemaining)} />
          <MetricCard title="اعتماد السجناء" value={formatCurrency(totals.prisonersApproved)} />
          <MetricCard title="مصروف السجناء" value={formatCurrency(totals.prisonersUsed)} />
          <MetricCard title="متبقي السجناء" value={formatCurrency(totals.prisonersRemaining)} />
          <MetricCard title="المصروف العام" value={formatCurrency(totals.generalUsed)} />
          <MetricCard title="إجمالي الاعتماد العام" value={formatCurrency(totals.grandApproved)} />
          <MetricCard title="إجمالي المصروف العام" value={formatCurrency(totals.grandUsed)} />
        </section>

        {!isReady ? <LoadingBlock label="جارٍ تحميل السجلات المالية..." /> : null}

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black">التفاصيل المالية</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                ابحث وفلتر حسب القسم ثم راجع السجلات المالية المفصولة.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 lg:max-w-5xl lg:flex-row lg:items-end lg:justify-end">
              <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
              <select
                value={sectionFilter}
                onChange={(event) =>
                  setSectionFilter(
                    event.target.value as "all" | "patients" | "prisoners" | "general",
                  )
                }
                className={`${fieldClass} lg:max-w-[12rem]`}
              >
                <option value="all">كل الأقسام</option>
                <option value="patients">المرضى</option>
                <option value="prisoners">السجناء</option>
                <option value="general">عام</option>
              </select>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث بالاسم أو الوحدة أو الملاحظات"
                className={`${fieldClass} lg:max-w-sm`}
              />
            </div>
          </div>

          <div className="table-shell mt-6">
            <table className="w-full min-w-[1100px] text-right">
              <thead>
                <tr>
                  {["القسم", "الوحدة", "الاسم", "الاعتماد", "المصروف", "المتبقي", "ملاحظات"].map((head) => (
                    <th
                      key={head}
                      className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]"
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {financePagination.paginatedItems.map((row) => (
                  <tr key={row.id}>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">
                      {row.section === "patients"
                        ? "المرضى"
                        : row.section === "prisoners"
                          ? "السجناء"
                          : "عام"}
                    </td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{row.module}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4 font-black">{row.name}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.approved)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.used)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.remaining)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--muted)]">لا توجد نتائج مطابقة.</div>
            ) : null}
          </div>

          <PaginationControls
            page={financePagination.page}
            totalPages={financePagination.totalPages}
            totalItems={financePagination.totalItems}
            rangeStart={financePagination.rangeStart}
            rangeEnd={financePagination.rangeEnd}
            onPageChange={financePagination.setPage}
            onNext={financePagination.nextPage}
            onPrevious={financePagination.previousPage}
          />
        </section>
      </div>
    </ProtectedPage>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
