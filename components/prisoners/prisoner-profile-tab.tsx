import { getPrisonerFinancialStatus } from "@/lib/prisoners";
import type { PrisonerRecord } from "@/types/prisoner";

interface PrisonerProfileTabProps {
  prisoner: PrisonerRecord;
}

export default function PrisonerProfileTab({ prisoner }: PrisonerProfileTabProps) {
  const status = prisoner.status ?? getPrisonerFinancialStatus(prisoner);
  const fields = [
    { label: "ط§ط³ظ… ط§ظ„ط³ط¬ظٹظ†", value: prisoner.name },
    { label: "ط±ظ‚ظ… ط§ظ„ظ‡ظˆظٹط©", value: prisoner.nationalId || "ط؛ظٹط± ظ…ط­ط¯ط¯" },
    { label: "ط±ظ‚ظ… ط§ظ„ظ‚ط¶ظٹط©", value: prisoner.caseNumber || "ط؛ظٹط± ظ…ط­ط¯ط¯" },
    { label: "ظ†ظˆط¹ ط§ظ„ظ‚ط¶ظٹط©", value: prisoner.caseType || "ط؛ظٹط± ظ…ط­ط¯ط¯" },
    { label: "ط§ط³ظ… ط§ظ„ط³ط¬ظ†", value: prisoner.prisonName },
    { label: "ط§ظ„ط­ط§ظ„ط©", value: status },
    { label: "طھط§ط±ظٹط® ط§ظ„ط¯ط®ظˆظ„", value: prisoner.entryDate ? new Date(prisoner.entryDate).toLocaleDateString("ar-YE") : "ط؛ظٹط± ظ…ط­ط¯ط¯" },
    { label: "طھط§ط±ظٹط® ط§ظ„ط¥ظپط±ط§ط¬ ط§ظ„ظ…طھظˆظ‚ط¹", value: prisoner.expectedReleaseDate ? new Date(prisoner.expectedReleaseDate).toLocaleDateString("ar-YE") : "ط؛ظٹط± ظ…ط­ط¯ط¯" },
    { label: "طھط§ط±ظٹط® ط§ظ„ط¥ظپط±ط§ط¬ ط§ظ„ظپط¹ظ„ظٹ", value: prisoner.actualReleaseDate ? new Date(prisoner.actualReleaseDate).toLocaleDateString("ar-YE") : "ظ„ظ… ظٹطھظ… ط§ظ„ط¥ظپط±ط§ط¬" },
    { label: "ط§ظ„ظ…ظˆط¸ظپ ط§ظ„ظ…ط³ط¤ظˆظ„", value: prisoner.assignedEmployee || "ط؛ظٹط± ظ…ط­ط¯ط¯" },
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
          <p className="text-xs font-bold text-[var(--text-muted)]">ظ…ظ„ط§ط­ط¸ط§طھ</p>
          <p className="mt-2 leading-7 text-[var(--text-soft)]">{prisoner.notes}</p>
        </div>
      ) : null}
    </div>
  );
}
