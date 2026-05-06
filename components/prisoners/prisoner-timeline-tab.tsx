"use client";

import EmptyState from "@/components/feedback/empty-state";
import type { PrisonerLogRecord } from "@/types/prisoner";

interface Props {
  logs: PrisonerLogRecord[];
}

const EVENT_ICONS: Record<string, string> = {
  "ط¯ط®ظˆظ„": "ًںڈ›ï¸ڈ",
  "طھط­ط¯ظٹط« ظ‚ط¶ظٹط©": "âڑ–ï¸ڈ",
  "ط¯ظپط¹ ظ…ط¨ظ„ط؛": "ًں’°",
  "ط§ط¹طھظ…ط§ط¯": "âœ…",
  "ط®ط±ظˆط¬": "ًںڑھ",
};

const EVENT_COLORS: Record<string, string> = {
  "ط¯ط®ظˆظ„": "border-sky-500/30 bg-sky-500/10",
  "طھط­ط¯ظٹط« ظ‚ط¶ظٹط©": "border-amber-500/30 bg-amber-500/10",
  "ط¯ظپط¹ ظ…ط¨ظ„ط؛": "border-emerald-500/30 bg-emerald-500/10",
  "ط§ط¹طھظ…ط§ط¯": "border-violet-500/30 bg-violet-500/10",
  "ط®ط±ظˆط¬": "border-rose-500/30 bg-rose-500/10",
};

export default function PrisonerTimelineTab({ logs }: Props) {
  if (logs.length === 0) {
    return <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط£ط­ط¯ط§ط« ظ…ط³ط¬ظ„ط©" description="ط³ظٹطھظ… طھط³ط¬ظٹظ„ ط§ظ„ط£ط­ط¯ط§ط« طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¹ظ†ط¯ ط¥ط¬ط±ط§ط، طھط؛ظٹظٹط±ط§طھ ط¹ظ„ظ‰ ظ…ظ„ظپ ط§ظ„ط³ط¬ظٹظ†." />;
  }

  return (
    <div className="space-y-1">
      <h3 className="mb-4 text-lg font-black">ط§ظ„ط³ط¬ظ„ ط§ظ„ط²ظ…ظ†ظٹ</h3>
      <div className="relative border-r-2 border-[var(--border-color)] pr-6">
        {logs.map((log, i) => (
          <div key={log.id} className="relative mb-6 last:mb-0">
            {/* Timeline dot */}
            <div className="absolute -right-[1.85rem] top-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] text-xs">
              {EVENT_ICONS[log.action] ?? "ًں“Œ"}
            </div>
            {/* Card */}
            <div className={`rounded-2xl border p-4 ${EVENT_COLORS[log.action] ?? "border-[var(--border-color)] bg-[var(--surface-2)]"}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-1 text-xs font-black">
                  {log.action}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleDateString("ar-YE")} â€” {new Date(log.createdAt).toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" })}
                </span>
                {log.createdBy ? (
                  <span className="text-xs text-[var(--text-muted)]">ط¨ظˆط§ط³ط·ط©: {log.createdBy}</span>
                ) : null}
              </div>
              {log.details ? (
                <p className="mt-2 text-sm leading-6">{log.details}</p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

