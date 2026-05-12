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

function Actions({
  item,
  onEdit,
  onDelete,
}: {
  item: PrisonerRecord;
  onEdit: (prisoner: PrisonerRecord) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onEdit(item)}
        className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300 transition hover:bg-sky-500/25"
      >
        طھط¹ط¯ظٹظ„
      </button>
      <button
        type="button"
        onClick={() => onDelete(item.id)}
        className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/25"
      >
        ط­ط°ظپ
      </button>
    </div>
  );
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
        ظ„ط§ طھظˆط¬ط¯ ط³ط¬ظ„ط§طھ ط³ط¬ظ†ط§ط، ظ…ط·ط§ط¨ظ‚ط© ظ„ظ„ط¨ط­ط« ط£ظˆ ط§ظ„ظپظ„طھط±ط© ط§ظ„ط­ط§ظ„ظٹط©.
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 lg:hidden">
        {prisoners.map((item) => {
          const remaining = getPrisonerRemainingAmount(item);
          const status = getPrisonerFinancialStatus(item);
          const isOpenApproval = String(item.approvedType).includes("مفتوح");

          return (
            <article
              key={item.id}
              className="rounded-[1.6rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 shadow-[0_18px_40px_rgba(2,8,23,0.16)]"
            >
              <div className="flex items-start gap-3">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] text-xs font-black text-[var(--text-muted)]"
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
                  {item.profileImageUrl ? "" : "طµظˆط±ط©"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-black text-white">{item.name}</p>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        {item.prisonerNumber || `#${item.id}`}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${getPrisonerStatusTone(
                        status,
                      )}`}
                    >
                      {status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--text-muted)]">
                    {item.prisonName} - {item.prisonCity}
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{item.hospital}</p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <InfoCard label="ط§ظ„ط¬ظ‡ط©" value={item.authority} />
                <InfoCard label="ط§ظ„طھط´ط®ظٹطµ" value={item.diagnosis} />
                <InfoCard
                  label="ط§ظ„ط§ط¹طھظ…ط§ط¯"
                  value={isOpenApproval ? "ظ…ظپطھظˆط­" : formatCurrency(item.approvedAmount)}
                />
                <InfoCard label="ط§ظ„ظ…طµط±ظˆظپ" value={formatCurrency(item.usedAmount)} />
                <InfoCard label="ط§ظ„ظ…طھط¨ظ‚ظٹ" value={remaining === null ? "ظ…ظپطھظˆط­" : formatCurrency(remaining)} />
                <InfoCard label="ط§ظ„ظ…ط±ظپظ‚ط§طھ" value={String(attachmentCounts[item.id] ?? 0)} />
              </div>

              {item.treatmentReason ? (
                <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-muted)]">
                  ط³ط¨ط¨ ط§ظ„ط®ط±ظˆط¬: <span className="font-bold text-[var(--text-primary)]">{item.treatmentReason}</span>
                </div>
              ) : null}

              <div className="mt-4">
                <Actions item={item} onEdit={onEdit} onDelete={onDelete} />
              </div>
            </article>
          );
        })}
      </div>

      <div className="table-shell hidden lg:block">
        <table className="w-full min-w-[1380px] text-right">
          <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
            <tr>
              {[
                "ط§ظ„ط§ط³ظ…",
                "ط±ظ‚ظ… ط§ظ„ط³ط¬ظٹظ†",
                "ط§ط³ظ… ط§ظ„ط³ط¬ظ†",
                "ط§ظ„ظ…ط­ط§ظپط¸ط©",
                "ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط³ط¤ظˆظ„ط©",
                "ط§ظ„ظ…ط³طھط´ظپظ‰",
                "ط§ظ„طھط´ط®ظٹطµ",
                "ط§ظ„ط§ط¹طھظ…ط§ط¯",
                "ط§ظ„ظ…طµط±ظˆظپ",
                "ط§ظ„ظ…طھط¨ظ‚ظٹ",
                "ط§ظ„ط­ط§ظ„ط©",
                "ط¥ط¬ط±ط§ط،",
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
              const isOpenApproval = String(item.approvedType).includes("مفتوح");

              return (
                <tr key={item.id} className="border-t border-[var(--border-color)] align-top">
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
                        {item.profileImageUrl ? "" : "طµظˆط±ط©"}
                      </div>
                      <div>
                        <div className="font-black">{item.name}</div>
                        <div className="mt-1 text-xs text-[var(--text-muted)]">
                          ط£ط¶ظٹظپ ظپظٹ {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                        </div>
                        <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                          ط§ظ„ظ…ط±ظپظ‚ط§طھ: {attachmentCounts[item.id] ?? 0}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-[var(--text-muted)]">{item.prisonerNumber || `#${item.id}`}</td>
                  <td className="px-4 py-4 font-semibold">{item.prisonName}</td>
                  <td className="px-4 py-4 text-[var(--text-muted)]">{item.prisonCity}</td>
                  <td className="px-4 py-4 text-[var(--text-muted)]">{item.authority}</td>
                  <td className="px-4 py-4">
                    {item.hospital}
                    {item.referredToSanaa ? (
                      <div className="mt-1 text-xs font-bold text-amber-300">ظ…ط­ظˆظ„ ط¥ظ„ظ‰ طµظ†ط¹ط§ط،</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-[var(--text-muted)]">
                    <div>{item.diagnosis}</div>
                    {item.treatmentReason ? (
                      <div className="mt-1 text-xs">ط³ط¨ط¨ ط§ظ„ط®ط±ظˆط¬: {item.treatmentReason}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 font-semibold">
                    {isOpenApproval ? "ظ…ظپطھظˆط­" : formatCurrency(item.approvedAmount)}
                  </td>
                  <td className="px-4 py-4">{formatCurrency(item.usedAmount)}</td>
                  <td className="px-4 py-4">
                    {remaining === null ? "ظ…ظپطھظˆط­" : formatCurrency(remaining)}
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
                    <Actions item={item} onEdit={onEdit} onDelete={onDelete} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface)] p-3">
      <p className="text-xs font-bold text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-black text-white">{value || "ط؛ظٹط± ظ…ط­ط¯ط¯"}</p>
    </div>
  );
}
