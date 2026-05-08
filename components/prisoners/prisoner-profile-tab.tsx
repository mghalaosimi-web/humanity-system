import { getPrisonerFinancialStatus } from "@/lib/prisoners";
import type { PrisonerRecord } from "@/types/prisoner";

interface PrisonerProfileTabProps {
  prisoner: PrisonerRecord;
}

export default function PrisonerProfileTab({ prisoner }: PrisonerProfileTabProps) {
  const status = prisoner.status ?? getPrisonerFinancialStatus(prisoner);
  const fields = [
    { label: "اسم السجين", value: prisoner.name },
    { label: "رقم الهوية", value: prisoner.nationalId || "غير محدد" },
    { label: "رقم القضية", value: prisoner.caseNumber || "غير محدد" },
    { label: "نوع القضية", value: prisoner.caseType || "غير محدد" },
    { label: "اسم السجن", value: prisoner.prisonName },
    { label: "الحالة", value: status },
    { label: "تاريخ الدخول", value: prisoner.entryDate ? new Date(prisoner.entryDate).toLocaleDateString("ar-YE") : "غير محدد" },
    { label: "تاريخ الإفراج المتوقع", value: prisoner.expectedReleaseDate ? new Date(prisoner.expectedReleaseDate).toLocaleDateString("ar-YE") : "غير محدد" },
    { label: "تاريخ الإفراج الفعلي", value: prisoner.actualReleaseDate ? new Date(prisoner.actualReleaseDate).toLocaleDateString("ar-YE") : "لم يتم الإفراج" },
    { label: "الموظف المسؤول", value: prisoner.assignedEmployee || "غير محدد" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <p className="text-xs font-bold text-[var(--text-muted)]">{field.label}</p>
            <p className="mt-2 font-black">{field.value}</p>
          </div>
        ))}
      </div>

      {prisoner.notes ? (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
          <p className="text-xs font-bold text-[var(--text-muted)]">ملاحظات</p>
          <p className="mt-2 leading-7 text-[var(--text-soft)]">{prisoner.notes}</p>
        </div>
      ) : null}
    </div>
  );
}

