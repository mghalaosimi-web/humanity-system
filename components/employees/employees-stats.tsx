import { getEmployeeStats } from "@/lib/employees";
import type { EmployeeRecord } from "@/types/employee";

export default function EmployeesStats({
  employees,
}: {
  employees: EmployeeRecord[];
}) {
  const stats = getEmployeeStats(employees);

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="إجمالي الموظفين" value={String(stats.total)} />
      <StatCard label="الحسابات النشطة" value={String(stats.active)} tone="success" />
      <StatCard label="بانتظار الموافقة" value={String(stats.pending)} tone="warning" />
      <StatCard label="الحسابات الموقوفة" value={String(stats.suspended)} tone="danger" />
    </section>
  );
}

function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-500/20 bg-emerald-500/10"
      : tone === "warning"
        ? "border-amber-500/20 bg-amber-500/10"
        : tone === "danger"
          ? "border-rose-500/20 bg-rose-500/10"
          : "border-[var(--border-color)] bg-[var(--surface-2)]";

  return (
    <div className={`glass-panel rounded-[1.75rem] border p-5 ${toneClass}`}>
      <p className="text-sm text-[var(--text-muted)]">{label}</p>
      <p className="mt-3 text-3xl font-black">{value}</p>
    </div>
  );
}
