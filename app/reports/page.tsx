"use client";

import { useMemo, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import {
  useCasesData,
  usePharmacyData,
  usePrisonersData,
  useSuppliesData,
} from "@/hooks/use-system-data";

type ReportTab = "overview" | "patients" | "prisoners" | "finance" | "pharmacy";

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>("overview");
  const { records: cases } = useCasesData();
  const { records: prisoners } = usePrisonersData();
  const { records: pharmacy } = usePharmacyData();
  const { records: supplies } = useSuppliesData();

  const financeSummary = useMemo(() => {
    const patientsApproved = cases.reduce((sum, item) => sum + item.approvedAmount, 0);
    const patientsSpent = cases.reduce((sum, item) => sum + item.usedAmount, 0);
    const prisonersApproved = prisoners.reduce((sum, item) => sum + item.approvedAmount, 0);
    const prisonersSpent = prisoners.reduce((sum, item) => sum + item.usedAmount, 0);
    const pharmacySpent = pharmacy.reduce((sum, item) => sum + item.price, 0);
    const suppliesSpent = supplies.reduce((sum, item) => sum + item.price, 0);

    return {
      patientsApproved,
      patientsSpent,
      prisonersApproved,
      prisonersSpent,
      pharmacySpent,
      suppliesSpent,
    };
  }, [cases, pharmacy, prisoners, supplies]);

  const patientTopCases = useMemo(
    () =>
      [...cases]
        .sort((first, second) => second.usedAmount - first.usedAmount)
        .slice(0, 5),
    [cases],
  );

  const prisonerTopFiles = useMemo(
    () =>
      [...prisoners]
        .sort((first, second) => second.usedAmount - first.usedAmount)
        .slice(0, 5),
    [prisoners],
  );

  return (
    <ProtectedPage section="reports">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">التقارير المؤسسية</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">تقارير مفصولة حسب الوحدات</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            نظرة تنفيذية على المرضى والسجناء والمالية والصيدلية دون بطاقات صامتة أو
            أماكن Placeholder.
          </p>
        </section>

        <section className="flex flex-wrap gap-2">
          {[
            ["overview", "نظرة عامة"],
            ["patients", "المرضى"],
            ["prisoners", "السجناء"],
            ["finance", "المالية"],
            ["pharmacy", "الصيدلية"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as ReportTab)}
              className={`rounded-2xl px-5 py-3 text-sm font-black transition ${
                activeTab === id
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)]"
              }`}
            >
              {label}
            </button>
          ))}
        </section>

        {activeTab === "overview" ? (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard title="إجمالي الحالات" value={cases.length} />
            <StatCard title="إجمالي السجناء" value={prisoners.length} />
            <StatCard title="سجلات الصيدلية" value={pharmacy.length} />
            <StatCard title="سجلات المستلزمات" value={supplies.length} />
          </section>
        ) : null}

        {activeTab === "patients" ? (
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">تقرير المرضى والحالات</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <StatCard title="اعتماد المرضى" value={formatCurrency(financeSummary.patientsApproved)} />
              <StatCard title="مصروف المرضى" value={formatCurrency(financeSummary.patientsSpent)} />
              <StatCard title="أعلى 5 حالات" value={patientTopCases.length} />
            </div>
            <ReportList
              className="mt-6"
              title="أعلى الحالات تكلفة"
              rows={patientTopCases.map((item) => ({
                title: item.name,
                subtitle: `${item.caseType} - ${item.hospital}`,
                value: formatCurrency(item.usedAmount),
              }))}
              emptyLabel="لا توجد حالات بعد."
            />
          </section>
        ) : null}

        {activeTab === "prisoners" ? (
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">تقرير السجناء</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <StatCard title="اعتماد السجناء" value={formatCurrency(financeSummary.prisonersApproved)} />
              <StatCard title="مصروف السجناء" value={formatCurrency(financeSummary.prisonersSpent)} />
              <StatCard title="أعلى 5 ملفات" value={prisonerTopFiles.length} />
            </div>
            <ReportList
              className="mt-6"
              title="أعلى ملفات السجناء تكلفة"
              rows={prisonerTopFiles.map((item) => ({
                title: item.name,
                subtitle: `${item.prisonName} - ${item.hospital}`,
                value: formatCurrency(item.usedAmount),
              }))}
              emptyLabel="لا توجد سجلات سجناء بعد."
            />
          </section>
        ) : null}

        {activeTab === "finance" ? (
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">التقرير المالي</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <StatCard title="اعتماد المرضى" value={formatCurrency(financeSummary.patientsApproved)} />
              <StatCard title="مصروف المرضى" value={formatCurrency(financeSummary.patientsSpent)} />
              <StatCard title="اعتماد السجناء" value={formatCurrency(financeSummary.prisonersApproved)} />
              <StatCard title="مصروف السجناء" value={formatCurrency(financeSummary.prisonersSpent)} />
              <StatCard title="مصروف الصيدلية" value={formatCurrency(financeSummary.pharmacySpent)} />
              <StatCard title="مصروف المستلزمات" value={formatCurrency(financeSummary.suppliesSpent)} />
            </div>
          </section>
        ) : null}

        {activeTab === "pharmacy" ? (
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">تقرير الصيدلية</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <StatCard title="عمليات الصرف" value={pharmacy.length} />
              <StatCard title="إجمالي المصروف" value={formatCurrency(financeSummary.pharmacySpent)} />
              <StatCard title="عمليات المستلزمات" value={supplies.length} />
            </div>
            <ReportList
              className="mt-6"
              title="آخر عمليات الصرف"
              rows={pharmacy.slice(0, 5).map((item) => ({
                title: item.medicineName,
                subtitle: item.patientName,
                value: formatCurrency(item.price),
              }))}
              emptyLabel="لا توجد عمليات صرف بعد."
            />
          </section>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function StatCard({ title, value }: { title: string; value: string | number }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

function ReportList({
  title,
  rows,
  emptyLabel,
  className = "",
}: {
  title: string;
  rows: Array<{ title: string; subtitle: string; value: string }>;
  emptyLabel: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <h3 className="text-lg font-black">{title}</h3>
      {rows.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-color)] p-5 text-sm text-[var(--muted)]">
          {emptyLabel}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {rows.map((row, index) => (
            <div
              key={`${row.title}-${row.subtitle}-${index}`}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black">{row.title}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">{row.subtitle}</p>
                </div>
                <span className="text-sm font-black">{row.value}</span>
              </div>
            </div>
          ))}
        </div>
      )}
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
