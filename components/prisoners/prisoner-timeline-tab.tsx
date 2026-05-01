"use client";

import EmptyState from "@/components/feedback/empty-state";
import type { PrisonerLogRecord } from "@/types/prisoner";

interface Props {
  logs: PrisonerLogRecord[];
}

const EVENT_ICONS: Record<string, string> = {
  "دخول": "🏛️",
  "تحديث قضية": "⚖️",
  "دفع مبلغ": "💰",
  "اعتماد": "✅",
  "خروج": "🚪",
};

const EVENT_COLORS: Record<string, string> = {
  "دخول": "border-sky-500/30 bg-sky-500/10",
  "تحديث قضية": "border-amber-500/30 bg-amber-500/10",
  "دفع مبلغ": "border-emerald-500/30 bg-emerald-500/10",
  "اعتماد": "border-violet-500/30 bg-violet-500/10",
  "خروج": "border-rose-500/30 bg-rose-500/10",
};

export default function PrisonerTimelineTab({ logs }: Props) {
  if (logs.length === 0) {
    return <EmptyState title="لا توجد أحداث مسجلة" description="سيتم تسجيل الأحداث تلقائيًا عند إجراء تغييرات على ملف السجين." />;
  }

  return (
    <div className="space-y-1">
      <h3 className="mb-4 text-lg font-black">السجل الزمني</h3>
      <div className="relative border-r-2 border-[var(--border-color)] pr-6">
        {logs.map((log, i) => (
          <div key={log.id} className="relative mb-6 last:mb-0">
            {/* Timeline dot */}
            <div className="absolute -right-[1.85rem] top-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] text-xs">
              {EVENT_ICONS[log.eventType] ?? "📌"}
            </div>
            {/* Card */}
            <div className={`rounded-2xl border p-4 ${EVENT_COLORS[log.eventType] ?? "border-[var(--border-color)] bg-[var(--surface-2)]"}`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-1 text-xs font-black">
                  {log.eventType}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {new Date(log.date).toLocaleDateString("ar-YE")} — {new Date(log.date).toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" })}
                </span>
                {log.createdBy ? (
                  <span className="text-xs text-[var(--text-muted)]">بواسطة: {log.createdBy}</span>
                ) : null}
              </div>
              {log.description ? (
                <p className="mt-2 text-sm leading-6">{log.description}</p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
