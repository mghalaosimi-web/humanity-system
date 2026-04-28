import { formatCurrency } from "@/lib/cases";
import {
  getPrisonerFinancialStatus,
  getPrisonerRemainingAmount,
  getPrisonerStatusTone,
} from "@/lib/prisoners";
import { PrisonerRecord } from "@/types/prisoner";

interface PrisonersTableProps {
  prisoners: PrisonerRecord[];
  attachmentCounts?: Record<number, number>;
  onEdit: (prisoner: PrisonerRecord) => void;
  onDelete: (id: number) => void;
}

export default function PrisonersTable({
  prisoners,
  attachmentCounts = {},
  onEdit,
  onDelete,
}: PrisonersTableProps) {
  if (!prisoners.length) {
    return (
      <div className="rounded-[1.75rem] border border-dashed border-[var(--border-color)] bg-[var(--surface-2)] px-6 py-12 text-center text-[var(--text-muted)]">
        لا توجد سجلات سجناء مطابقة للبحث أو الفلترة الحالية.
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
      <table className="w-full min-w-[1380px] text-right">
        <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
          <tr>
            {[
              "الاسم",
              "رقم السجين",
              "اسم السجن",
              "المحافظة",
              "الجهة المسؤولة",
              "المستشفى",
              "التشخيص",
              "الاعتماد",
              "المستخدم",
              "المتبقي",
              "الحالة",
              "إجراء",
            ].map((head) => (
              <th key={head} className="px-4 py-4 font-bold">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {prisoners.map((item) => {
            const remaining = getPrisonerRemainingAmount(item);
            const status = getPrisonerFinancialStatus(item);

            return (
              <tr
                key={item.id}
                className="border-t border-[var(--border-color)] align-top"
              >
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] text-xs font-black text-[var(--text-muted)]"
                      style={
                        item.profileImageUrl
                          ? {
                              backgroundImage: `url("${item.profileImageUrl}")`,
                              backgroundSize: "cover",
                              backgroundPosition: "center",
                            }
                          : undefined
                      }
                    >
                      {item.profileImageUrl ? "" : "صورة"}
                    </div>
                    <div>
                      <div className="font-black">{item.name}</div>
                      <div className="mt-1 text-xs text-[var(--text-muted)]">
                        أضيف في {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                      </div>
                      <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                        المرفقات: {attachmentCounts[item.id] ?? 0}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4 text-[var(--text-muted)]">
                  {item.prisonerNumber || "غير محدد"}
                </td>
                <td className="px-4 py-4 font-semibold">{item.prisonName}</td>
                <td className="px-4 py-4 text-[var(--text-muted)]">
                  {item.prisonCity}
                </td>
                <td className="px-4 py-4 text-[var(--text-muted)]">
                  {item.authority}
                </td>
                <td className="px-4 py-4">
                  {item.hospital}
                  {item.referredToSanaa ? (
                    <div className="mt-1 text-xs font-bold text-amber-300">
                      محول إلى صنعاء
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-4 text-[var(--text-muted)]">
                  <div>{item.diagnosis}</div>
                  {item.treatmentReason ? (
                    <div className="mt-1 text-xs">
                      سبب الخروج: {item.treatmentReason}
                    </div>
                  ) : null}
                </td>
                <td className="px-4 py-4 font-semibold">
                  {item.approvedType === "اعتماد مفتوح"
                    ? "مفتوح"
                    : formatCurrency(item.approvedAmount)}
                </td>
                <td className="px-4 py-4">{formatCurrency(item.usedAmount)}</td>
                <td className="px-4 py-4">
                  {remaining === null ? "مفتوح" : formatCurrency(remaining)}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${getPrisonerStatusTone(
                      status,
                    )}`}
                  >
                    {status}
                  </span>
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
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
