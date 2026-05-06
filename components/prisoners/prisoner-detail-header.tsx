import { formatCurrency } from "@/lib/cases";
import { getPrisonerFinancialStatus, getPrisonerStatusBadge } from "@/lib/prisoners";
import type { PrisonerRecord } from "@/types/prisoner";

interface PrisonerDetailHeaderProps {
  prisoner: PrisonerRecord;
}

export default function PrisonerDetailHeader({ prisoner }: PrisonerDetailHeaderProps) {
  const remaining = Math.max(prisoner.totalRequiredAmount - prisoner.totalPaidAmount, 0);
  const photo = prisoner.photo || prisoner.profileImageUrl;
  const status = prisoner.status ?? getPrisonerFinancialStatus(prisoner);

  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
        {/* Photo */}
        <div
          className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)]/30 bg-[var(--surface-3)] text-sm font-black text-[var(--text-muted)]"
          style={
            photo
              ? {
                  backgroundImage: `url("${photo}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          {photo ? "" : prisoner.name.charAt(0) || "؟"}
        </div>

        {/* Info */}
        <div className="flex-1 text-center md:text-right">
          <h1 className="text-3xl font-black">{prisoner.name}</h1>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 md:justify-start">
            <span className={`inline-flex rounded-full border px-4 py-1.5 text-sm font-black ${getPrisonerStatusBadge(status)}`}>
              {status}
            </span>
            {prisoner.caseNumber ? (
              <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-1.5 text-sm font-bold text-[var(--text-muted)]">
                قضية: {prisoner.caseNumber}
              </span>
            ) : null}
            <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-1.5 text-sm font-bold text-[var(--text-muted)]">
              {prisoner.prisonName}
            </span>
          </div>
          {prisoner.nationalId ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              الهوية: {prisoner.nationalId}
            </p>
          ) : null}
        </div>

        {/* Financial Summary */}
        <div className="flex shrink-0 flex-wrap gap-4 md:flex-col md:items-end">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-center">
            <p className="text-xs font-bold text-[var(--text-muted)]">المطلوب</p>
            <p className="mt-1 text-lg font-black">{formatCurrency(prisoner.totalRequiredAmount)}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-center">
            <p className="text-xs font-bold text-[var(--text-muted)]">المدفوع</p>
            <p className="mt-1 text-lg font-black text-emerald-400">{formatCurrency(prisoner.totalPaidAmount)}</p>
          </div>
          <div className="rounded-2xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 px-5 py-3 text-center">
            <p className="text-xs font-bold text-[var(--accent)]">المتبقي</p>
            <p className="mt-1 text-lg font-black text-[var(--accent)]">{formatCurrency(remaining)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
