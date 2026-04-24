import { formatCurrency } from "@/lib/cases";
import { MedicalSupplyRecord } from "@/types/supply";

interface SuppliesTableProps {
  supplies: MedicalSupplyRecord[];
  onEdit: (supply: MedicalSupplyRecord) => void;
  onDelete: (id: number) => void;
}

export default function SuppliesTable({
  supplies,
  onEdit,
  onDelete,
}: SuppliesTableProps) {
  if (!supplies.length) {
    return (
      <div className="rounded-[1.75rem] border border-dashed border-[var(--border-color)] bg-[var(--surface-2)] px-6 py-12 text-center text-[var(--text-muted)]">
        لا توجد مستلزمات مطابقة للبحث الحالي.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
      <table className="w-full min-w-[980px] text-right">
        <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
          <tr>
            {[
              "المريض",
              "المصدر",
              "النوع",
              "اسم المستلزم",
              "السعر",
              "ملاحظات",
              "التاريخ",
              "إجراء",
            ].map((head) => (
              <th key={head} className="px-4 py-4 font-bold">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {supplies.map((item) => (
            <tr key={item.id} className="border-t border-[var(--border-color)]">
              <td className="px-4 py-4 font-black">{item.patientName}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">
                {item.patientSource}
              </td>
              <td className="px-4 py-4">
                <span className="rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-1 text-xs font-black text-[var(--accent)]">
                  {item.supplyType}
                </span>
              </td>
              <td className="px-4 py-4">{item.supplyName}</td>
              <td className="px-4 py-4 font-bold">{formatCurrency(item.price)}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">
                {item.notes || "لا يوجد"}
              </td>
              <td className="px-4 py-4 text-sm text-[var(--text-muted)]">
                {new Date(item.createdAt).toLocaleDateString("ar-YE")}
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300 transition hover:bg-sky-500/25"
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/25"
                  >
                    حذف
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
