"use client";

import { useMemo, useState } from "react";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ExportActions from "@/components/shared/export-actions";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  useCasesData,
  useEmployeeAllowancesData,
  useFoodBasketDistributionsData,
  useHospitalServicesData,
  usePharmacyData,
  usePrisonersData,
  useSuppliesData,
  useUsersData,
} from "@/hooks/use-system-data";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";

export default function ReportsPage() {
  const toast = useToast();
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: pharmacy, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const { records: allowances, isReady: allowancesReady } = useEmployeeAllowancesData();
  const { records: foodDistributions, isReady: foodReady } = useFoodBasketDistributionsData();
  const { records: services, isReady: servicesReady } = useHospitalServicesData();
  const { records: users, isReady: usersReady } = useUsersData();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  const isReady =
    casesReady &&
    prisonersReady &&
    pharmacyReady &&
    suppliesReady &&
    allowancesReady &&
    foodReady &&
    servicesReady &&
    usersReady;

  const summary = useMemo(() => {
    const caseApprovals = cases.reduce(
      (sum, item) => sum + (item.approvals ?? []).reduce((itemSum, approval) => itemSum + (approval.amount ?? 0), 0),
      0,
    );
    const caseExpenses = cases.reduce(
      (sum, item) => sum + (item.expenses ?? []).reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const deathExpenses = cases.reduce(
      (sum, item) => sum + (item.deathExpenses ?? []).reduce((itemSum, expense) => itemSum + expense.amount, 0),
      0,
    );
    const prisonerApproved = prisoners.reduce((sum, item) => sum + item.approvedAmount, 0);
    const prisonerUsed = prisoners.reduce((sum, item) => sum + item.usedAmount, 0);
    const pharmacyTotal = pharmacy.reduce((sum, item) => sum + item.price, 0);
    const suppliesTotal = supplies.reduce((sum, item) => sum + item.price, 0);
    const allowancesTotal = allowances.reduce((sum, item) => sum + item.amount, 0);
    const foodTotal = foodDistributions.reduce((sum, item) => sum + item.totalCost, 0);
    const activeUsers = users.filter((item) => item.accountStatus === "نشط").length;
    const pendingUsers = users.filter((item) => item.accountStatus === "بانتظار موافقة مدير النظام").length;
    const deceasedCases = cases.filter((item) => item.beneficiaryStatus === "متوفى").length;
    const dailyReportsCount = cases.reduce((sum, item) => sum + (item.dailyReports ?? []).length, 0);
    

    return {
      totalCases: cases.length,
      totalPrisoners: prisoners.length,
      activeUsers,
      pendingUsers,
      deceasedCases,
      totalApproved: caseApprovals + prisonerApproved,
      totalUsed:
        caseExpenses +
        deathExpenses +
        prisonerUsed +
        pharmacyTotal +
        suppliesTotal +
        allowancesTotal +
        foodTotal,
      deathExpenses,
      pharmacyTotal,
      suppliesTotal,
      allowancesTotal,
      foodTotal,
      dailyReportsCount,
      activeHospitalServices: services.filter((item) => item.isActive).length,
    };
  }, [allowances, cases, foodDistributions, pharmacy, prisoners, services, supplies, users]);

  const smartHighlights = useMemo(
    () => [
      `عدد الحالات المتوفاة المسجلة: ${summary.deceasedCases}`,
      `إجمالي مصروفات الوفاة: ${formatCurrency(summary.deathExpenses)}`,
      `عدد الحسابات المعلقة بانتظار الموافقة: ${summary.pendingUsers}`,
      `إجمالي اعتمادات الموظفين: ${formatCurrency(summary.allowancesTotal)}`,
      `إجمالي السلات الغذائية الموزعة: ${formatCurrency(summary.foodTotal)}`,
      `عدد التقارير اليومية للحالات: ${summary.dailyReportsCount}`,
    ],
    [summary],
  );

  const topCostCases = [...cases]
    .sort(
      (a, b) =>
        (b.expenses ?? []).reduce((sum, item) => sum + item.amount, 0) -
        (a.expenses ?? []).reduce((sum, item) => sum + item.amount, 0),
    )
    .slice(0, 6);

  const topFoodAreas = Object.entries(
    foodDistributions.reduce<Record<string, number>>((acc, item) => {
      const key = item.beneficiaryName || "غير محدد";
      acc[key] = (acc[key] ?? 0) + item.totalCost;
      return acc;
    }, {}),
  )
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const exportRows = [
    {
      label: "إجمالي الحالات",
      value: summary.totalCases.toString(),
    },
    {
      label: "إجمالي السجناء",
      value: summary.totalPrisoners.toString(),
    },
    {
      label: "إجمالي الاعتمادات",
      value: formatCurrency(summary.totalApproved),
    },
    {
      label: "إجمالي المصروف",
      value: formatCurrency(summary.totalUsed),
    },
    {
      label: "مصروفات الوفاة",
      value: formatCurrency(summary.deathExpenses),
    },
    {
      label: "الصيدلية",
      value: formatCurrency(summary.pharmacyTotal),
    },
    {
      label: "المستلزمات",
      value: formatCurrency(summary.suppliesTotal),
    },
    {
      label: "اعتمادات الموظفين",
      value: formatCurrency(summary.allowancesTotal),
    },
    {
      label: "السلات الغذائية",
      value: formatCurrency(summary.foodTotal),
    },
  ];

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("reports-export.xlsx", [
      {
        name: "الملخص",
        rows: exportRows.map((item) => ({
          البيان: item.label,
          القيمة: item.value,
        })),
      },
      {
        name: "الملخص الذكي",
        rows: smartHighlights.map((item) => ({ الملاحظة: item })),
      },
    ]);
    toast.success("تم تصدير التقارير", "تم إنشاء ملف Excel لملخص التقارير والتحليلات.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "التقرير التحليلي الشامل",
      fileName: "reports-export",
      filtersLabel: search ? `بحث: ${search}` : "عرض عام شامل",
      stats: [
        { label: "إجمالي الحالات", value: summary.totalCases.toString() },
        { label: "إجمالي السجناء", value: summary.totalPrisoners.toString() },
        { label: "إجمالي الاعتمادات", value: formatCurrency(summary.totalApproved) },
        { label: "إجمالي المصروف", value: formatCurrency(summary.totalUsed) },
        { label: "مصروفات الوفاة", value: formatCurrency(summary.deathExpenses) },
        { label: "اعتمادات الموظفين", value: formatCurrency(summary.allowancesTotal) },
      ],
      columns: [
        { key: "label", label: "البيان" },
        { key: "value", label: "القيمة" },
      ],
      rows: exportRows,
      note: "يشمل هذا التقرير الحالات والسجناء والخدمات الداخلية والصيدلية والمستلزمات واعتمادات الموظفين والسلات الغذائية.",
    });
    toast.success("تم تجهيز PDF", "تم فتح التقرير التحليلي الجاهز للطباعة.");
  };

  return (
    <ProtectedPage section="reports">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">التقارير والتحليلات</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">قراءة تشغيلية ومالية شاملة لكل وحدات النظام</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            تعرض هذه الصفحة مؤشرات الحالات والسجناء والوفاة والخدمات والصيدلية والمستلزمات واعتمادات الموظفين والسلات الغذائية في لوحة تنفيذية موحدة.
          </p>
        </section>

        {!isReady ? <LoadingBlock label="جارٍ تحميل التقارير..." /> : null}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="إجمالي الحالات" value={summary.totalCases.toString()} />
          <MetricCard title="إجمالي السجناء" value={summary.totalPrisoners.toString()} />
          <MetricCard title="الحالات المتوفاة" value={summary.deceasedCases.toString()} />
          <MetricCard title="الحسابات النشطة" value={summary.activeUsers.toString()} />
          <MetricCard title="الخدمات الداخلية النشطة" value={summary.activeHospitalServices.toString()} />
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="إجمالي الاعتمادات" value={formatCurrency(summary.totalApproved)} />
          <MetricCard title="إجمالي المصروف" value={formatCurrency(summary.totalUsed)} />
          <MetricCard title="الصيدلية" value={formatCurrency(summary.pharmacyTotal)} />
          <MetricCard title="المستلزمات" value={formatCurrency(summary.suppliesTotal)} />
          <MetricCard title="السلات الغذائية" value={formatCurrency(summary.foodTotal)} />
        </div>

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black">ملخص ذكي</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                استنتاجات تشغيلية سريعة تساعد الإدارة على اتخاذ القرار.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
              <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="بحث داخل الصفحة"
                className={`${fieldClass} lg:max-w-sm`}
              />
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {smartHighlights
              .filter((item) =>
                debouncedSearch.trim()
                  ? item.toLowerCase().includes(debouncedSearch.trim().toLowerCase())
                  : true,
              )
              .map((item) => (
                <div
                  key={item}
                  className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm leading-7 text-[var(--muted)]"
                >
                  {item}
                </div>
              ))}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">أعلى الحالات تكلفة</h2>
            <div className="table-shell mt-6">
              <table className="w-full min-w-[860px] text-right">
                <thead>
                  <tr>
                    {["الحالة", "النوع", "المستشفى", "الإجمالي المصروف", "عدد التقارير اليومية"].map((head) => (
                      <th key={head} className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {topCostCases.map((item) => (
                    <tr key={item.id}>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 font-bold">{item.name}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.caseType}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{item.hospital}</td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">
                        {formatCurrency((item.expenses ?? []).reduce((sum, expense) => sum + expense.amount, 0))}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">{(item.dailyReports ?? []).length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">أهم المستفيدين في السلات الغذائية</h2>
            <div className="space-y-4 mt-6">
              {topFoodAreas.map((item) => (
                <div key={item.name} className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold">{item.name}</span>
                    <span className="text-sm text-[var(--muted)]">{formatCurrency(item.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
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
