"use client";

import { useMemo, useState } from "react";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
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
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";

type FinanceRow = {
  id: string;
  module: string;
  name: string;
  approved: number;
  used: number;
  remaining: number;
  notes: string;
};

export default function FinancePage() {
  const toast = useToast();
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: pharmacy, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const { records: allowances, isReady: allowancesReady } = useEmployeeAllowancesData();
  const { records: foodDistributions, isReady: foodReady } = useFoodBasketDistributionsData();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  const isReady =
    casesReady &&
    prisonersReady &&
    pharmacyReady &&
    suppliesReady &&
    allowancesReady &&
    foodReady;

  const financeRows = useMemo<FinanceRow[]>(() => {
    const caseRows = cases.map((item) => {
      const approved = (item.approvals ?? []).reduce((sum, approval) => sum + (approval.amount ?? 0), 0);
      const expenseUsed = (item.expenses ?? []).reduce((sum, expense) => sum + expense.amount, 0);
      const deathExpenses = (item.deathExpenses ?? []).reduce((sum, expense) => sum + expense.amount, 0);
      const remaining = approved - expenseUsed - deathExpenses;

      return {
        id: `case-${item.id}`,
        module: "الحالات",
        name: item.name,
        approved,
        used: expenseUsed + deathExpenses,
        remaining,
        notes:
          item.beneficiaryStatus === "متوفى"
            ? `وفاة مسجلة - مصروفات الوفاة: ${formatCurrency(deathExpenses)}`
            : item.approvedType,
      };
    });

    const prisonerRows = prisoners.map((item) => ({
      id: `prisoner-${item.id}`,
      module: "السجناء",
      name: item.name,
      approved: item.approvedAmount,
      used: item.usedAmount,
      remaining: item.approvedType.includes("مفتوح") ? 0 : item.approvedAmount - item.usedAmount,
      notes: item.approvedType,
    }));

    const pharmacyRows = pharmacy.map((item) => ({
      id: `pharmacy-${item.id}`,
      module: "الصيدلية",
      name: `${item.patientName} - ${item.medicineName}`,
      approved: 0,
      used: item.price,
      remaining: 0,
      notes: item.sourceType === "inside" ? "خدمة داخلية" : "تسعير خارجي يدوي",
    }));

    const suppliesRows = supplies.map((item) => ({
      id: `supply-${item.id}`,
      module: "المستلزمات",
      name: `${item.patientName} - ${item.supplyName}`,
      approved: 0,
      used: item.price,
      remaining: 0,
      notes: item.supplyType,
    }));

    const allowanceRows = allowances.map((item) => ({
      id: `allowance-${item.id}`,
      module: "اعتمادات الموظفين",
      name: item.employeeName || `موظف #${item.employeeId}`,
      approved: item.amount,
      used: item.amount,
      remaining: 0,
      notes: `${item.allowanceType} - ${item.reason}`,
    }));

    const foodRows = foodDistributions.map((item) => ({
      id: `food-${item.id}`,
      module: "السلات الغذائية",
      name: item.beneficiaryName || "مستفيد",
      approved: 0,
      used: item.totalCost,
      remaining: 0,
      notes: item.basketName || "سلة غذائية",
    }));

    return [
      ...caseRows,
      ...prisonerRows,
      ...pharmacyRows,
      ...suppliesRows,
      ...allowanceRows,
      ...foodRows,
    ];
  }, [allowances, cases, foodDistributions, pharmacy, prisoners, supplies]);

  const filteredRows = useMemo(() => financeRows.filter((row) => {
    const query = debouncedSearch.trim().toLowerCase();
    if (!query) return true;
    return `${row.module} ${row.name} ${row.notes}`.toLowerCase().includes(query);
  }), [debouncedSearch, financeRows]);
  const financePagination = usePagination(filteredRows, 12);

  const totals = useMemo(() => {
    const totalApproved = financeRows.reduce((sum, item) => sum + item.approved, 0);
    const totalUsed = financeRows.reduce((sum, item) => sum + item.used, 0);
    const totalRemaining = financeRows.reduce((sum, item) => sum + Math.max(item.remaining, 0), 0);
    const deathCosts = cases.reduce(
      (sum, item) => sum + (item.deathExpenses ?? []).reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const patientExpenses = cases.reduce(
      (sum, item) =>
        sum +
        (item.expenses ?? [])
          .filter((expense) => expense.expenseType === "مصروف مريض")
          .reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const companionExpenses = cases.reduce(
      (sum, item) =>
        sum +
        (item.expenses ?? [])
          .filter((expense) => expense.expenseType === "مصروف مرافق")
          .reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );

    return {
      totalApproved,
      totalUsed,
      totalRemaining,
      deathCosts,
      patientExpenses,
      companionExpenses,
      pharmacyTotal: pharmacy.reduce((sum, item) => sum + item.price, 0),
      suppliesTotal: supplies.reduce((sum, item) => sum + item.price, 0),
      allowancesTotal: allowances.reduce((sum, item) => sum + item.amount, 0),
      foodTotal: foodDistributions.reduce((sum, item) => sum + item.totalCost, 0),
    };
  }, [allowances, cases, financeRows, foodDistributions, pharmacy, supplies]);

  const exportRows = filteredRows.map((row) => ({
    module: row.module,
    name: row.name,
    approved: formatCurrency(row.approved),
    used: formatCurrency(row.used),
    remaining: formatCurrency(row.remaining),
    notes: row.notes,
  }));

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("finance-report.xlsx", [
      {
        name: "الملخص المالي",
        rows: [
          {
            "إجمالي الاعتمادات": formatCurrency(totals.totalApproved),
            "إجمالي المصروف": formatCurrency(totals.totalUsed),
            المتبقي: formatCurrency(totals.totalRemaining),
            "مصروفات الوفاة": formatCurrency(totals.deathCosts),
            "مصروف المريض": formatCurrency(totals.patientExpenses),
            "مصروف المرافق": formatCurrency(totals.companionExpenses),
            "الصيدلية": formatCurrency(totals.pharmacyTotal),
            "المستلزمات": formatCurrency(totals.suppliesTotal),
            "اعتمادات الموظفين": formatCurrency(totals.allowancesTotal),
            "السلات الغذائية": formatCurrency(totals.foodTotal),
          },
        ],
      },
      {
        name: "التفاصيل",
        rows: exportRows.map((row) => ({
          الوحدة: row.module,
          الاسم: row.name,
          الاعتماد: row.approved,
          المصروف: row.used,
          المتبقي: row.remaining,
          ملاحظات: row.notes,
        })),
      },
    ]);

    toast.success("تم تصدير المالية", "تم إنشاء ملف Excel يشمل الملخص والتفاصيل المالية.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "التقرير المالي الشامل",
      fileName: "finance-report",
      filtersLabel: search ? `بحث: ${search}` : "كل السجلات المالية",
      stats: [
        { label: "إجمالي الاعتمادات", value: formatCurrency(totals.totalApproved) },
        { label: "إجمالي المصروف", value: formatCurrency(totals.totalUsed) },
        { label: "المتبقي", value: formatCurrency(totals.totalRemaining) },
        { label: "مصروفات الوفاة", value: formatCurrency(totals.deathCosts) },
        { label: "اعتمادات الموظفين", value: formatCurrency(totals.allowancesTotal) },
        { label: "السلات الغذائية", value: formatCurrency(totals.foodTotal) },
      ],
      columns: [
        { key: "module", label: "الوحدة" },
        { key: "name", label: "الاسم" },
        { key: "approved", label: "الاعتماد" },
        { key: "used", label: "المصروف" },
        { key: "remaining", label: "المتبقي" },
        { key: "notes", label: "ملاحظات" },
      ],
      rows: exportRows,
      note: "التقرير المالي يجمع اعتمادات الحالات والسجناء، مصروفات الوفاة، مصروفات المرضى والمرافقين، الصيدلية، المستلزمات، اعتمادات الموظفين، والسلات الغذائية.",
    });
    toast.success("تم تجهيز PDF", "تم فتح التقرير المالي الشامل للطباعة.");
  };

  return (
    <ProtectedPage section="finance">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">الإدارة المالية</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">لوحة مالية تربط الاعتمادات والمصروفات بكل وحدات النظام</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            تعرض هذه الصفحة اعتمادات الحالات والسجناء، مصروفات الوفاة، مصروف المريض والمرافق، الصيدلية، المستلزمات الطبية، اعتمادات الموظفين، والسلات الغذائية.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="إجمالي الاعتمادات" value={formatCurrency(totals.totalApproved)} />
          <MetricCard title="إجمالي المصروف" value={formatCurrency(totals.totalUsed)} />
          <MetricCard title="المتبقي" value={formatCurrency(totals.totalRemaining)} />
          <MetricCard title="مصروفات الوفاة" value={formatCurrency(totals.deathCosts)} />
          <MetricCard title="اعتمادات الموظفين" value={formatCurrency(totals.allowancesTotal)} />
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="الصيدلية" value={formatCurrency(totals.pharmacyTotal)} />
          <MetricCard title="المستلزمات" value={formatCurrency(totals.suppliesTotal)} />
          <MetricCard title="السلات الغذائية" value={formatCurrency(totals.foodTotal)} />
          <MetricCard title="مصروف المريض" value={formatCurrency(totals.patientExpenses)} />
          <MetricCard title="مصروف المرافق" value={formatCurrency(totals.companionExpenses)} />
        </div>

        {!isReady ? <LoadingBlock label="جارٍ تحميل البيانات المالية..." /> : null}

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black">الجدول المالي</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                بحث موحد في الاعتمادات والمصروفات التشغيلية مع تصدير فوري.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
              <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث بالاسم أو الوحدة أو الملاحظات"
                className={`${fieldClass} lg:max-w-sm`}
              />
            </div>
          </div>

          <div className="table-shell mt-6">
            <table className="w-full min-w-[1180px] text-right">
              <thead>
                <tr>
                  {["الوحدة", "الاسم", "إجمالي الاعتماد", "إجمالي المصروف", "المتبقي", "ملاحظات"].map((head) => (
                    <th key={head} className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {financePagination.paginatedItems.map((row) => (
                  <tr key={row.id}>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">
                      <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1 text-xs font-bold">
                        {row.module}
                      </span>
                    </td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4 font-bold">{row.name}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.approved)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.used)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(row.remaining)}</td>
                    <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--muted)]">لا توجد نتائج مطابقة للبحث الحالي.</div>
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

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
