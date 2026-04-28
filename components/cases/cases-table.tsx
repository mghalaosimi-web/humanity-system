import Link from "next/link";
import type { CaseRecord } from "@/types/case";
import {
  formatCurrency,
  getCaseFinancialStatus,
  getCaseRemainingAmount,
  getFinancialStatusTone,
  isRepublicHospital,
  isSanaaReferral,
} from "@/lib/cases";

interface CasesTableProps {
  cases: CaseRecord[];
  attachmentCounts?: Record<number, number>;
  onEdit: (item: CaseRecord) => void;
  onDelete: (id: number) => void;
}

export default function CasesTable({
  cases,
  attachmentCounts = {},
  onEdit,
  onDelete,
}: CasesTableProps) {
  if (!cases.length) {
    return (
      <div className="rounded-[1.75rem] border border-dashed border-white/10 bg-slate-950/40 px-6 py-12 text-center text-slate-400">
        لا توجد نتائج مطابقة للبحث الحالي.
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-x-auto rounded-[1.75rem] border border-white/10 bg-slate-950/45">
      <table className="w-full min-w-[1440px] text-right">
        <thead className="bg-white/5 text-sm text-slate-400">
          <tr>
            <HeaderCell>الحالة</HeaderCell>
            <HeaderCell>النوع</HeaderCell>
            <HeaderCell>حالة المستفيد</HeaderCell>
            <HeaderCell>المستشفى والفرع</HeaderCell>
            <HeaderCell>التشخيص</HeaderCell>
            <HeaderCell>الاعتماد الحالي</HeaderCell>
            <HeaderCell>المعتمد</HeaderCell>
            <HeaderCell>المستخدم</HeaderCell>
            <HeaderCell>المتبقي</HeaderCell>
            <HeaderCell>الحالة المالية</HeaderCell>
            <HeaderCell>ملاحظات خاصة</HeaderCell>
            <HeaderCell>إجراءات</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {cases.map((item) => {
            const status = getCaseFinancialStatus(item);
            const remaining = getCaseRemainingAmount(item);
            const notes = [
              item.beneficiaryStatus === "متوفى" ? "تم تسجيل وفاة" : null,
              item.isPrisoner ? `سجين: ${item.prisonInfo?.prisonName ?? "غير محدد"}` : null,
              isRepublicHospital(item) ? "خدمات المستشفى الجمهوري مؤهلة للخصم" : null,
              isSanaaReferral(item) ? "محول إلى صنعاء" : null,
            ].filter(Boolean);

            return (
              <tr key={item.id} className="border-t border-white/6 align-top">
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-xs font-black text-slate-400"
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
                      <div className="font-semibold text-white">{item.name}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        {item.caseNumber ? `${item.caseNumber} - ` : ""}
                        أضيفت في {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                      </div>
                      <div className="mt-1 text-xs font-bold text-emerald-300">
                        المرفقات: {attachmentCounts[item.id] ?? 0}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4 text-slate-200">{item.caseType}</td>
                <td className="px-4 py-4 text-slate-200">{item.beneficiaryStatus}</td>
                <td className="px-4 py-4">
                  <div className="text-white">{item.hospital}</div>
                  <div className="mt-1 text-sm text-slate-500">{item.branch}</div>
                </td>
                <td className="px-4 py-4 text-slate-300">{item.diagnosis}</td>
                <td className="px-4 py-4 text-slate-200">{item.approvedType}</td>
                <td className="px-4 py-4 font-semibold text-white">
                  {item.approvedType === "اعتماد مفتوح"
                    ? "مفتوح"
                    : formatCurrency(item.approvedAmount)}
                </td>
                <td className="px-4 py-4 text-slate-200">{formatCurrency(item.usedAmount)}</td>
                <td className="px-4 py-4 font-semibold text-slate-100">
                  {remaining === null ? "مفتوح" : formatCurrency(remaining)}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getFinancialStatusTone(
                      status,
                    )}`}
                  >
                    {status}
                  </span>
                </td>
                <td className="px-4 py-4 text-sm text-slate-300">
                  {notes.length ? notes.join(" | ") : "لا يوجد"}
                </td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/25"
                    >
                      تعديل
                    </button>
                    <Link
                      href={`/cases/${item.id}`}
                      className="rounded-xl bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      التفاصيل
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25"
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

function HeaderCell({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-4 font-semibold">{children}</th>;
}
