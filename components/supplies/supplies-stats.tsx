import { formatCurrency } from "@/lib/cases";
import { MedicalSupplyRecord } from "@/types/supply";

export default function SuppliesStats({
  supplies,
}: {
  supplies: MedicalSupplyRecord[];
}) {
  const totalCost = supplies.reduce((sum, item) => sum + item.price, 0);
  const devices = supplies.filter((item) => item.supplyType === "جهاز").length;
  const tools = supplies.filter((item) => item.supplyType === "أداة جراحية").length;
  const operations = supplies.filter((item) => item.supplyType === "عملية").length;

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <StatCard title="إجمالي المستلزمات" value={supplies.length.toString()} />
      <StatCard title="الأجهزة" value={devices.toString()} />
      <StatCard title="الأدوات والعمليات" value={`${tools + operations}`} />
      <StatCard title="إجمالي التكلفة" value={formatCurrency(totalCost)} />
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel rounded-[1.75rem] p-5">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      <h3 className="mt-3 text-3xl font-black">{value}</h3>
    </div>
  );
}
