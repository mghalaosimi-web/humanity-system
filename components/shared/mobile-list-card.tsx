"use client";

import type { ReactNode } from "react";

type MobileListCardProps = {
  children?: ReactNode;
  summary?: ReactNode;
  details?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
};

export default function MobileListCard({
  children,
  summary,
  details,
  meta,
  actions,
  defaultOpen = false,
}: MobileListCardProps) {
  if (!summary && !details) {
    return (
      <article className="overflow-hidden rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 shadow-[var(--panel-shadow)] lg:hidden">
        {children}
      </article>
    );
  }

  return (
    <details
      className="overflow-hidden rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-[var(--panel-shadow)] lg:hidden"
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-4 marker:hidden">
        <div className="min-w-0 flex-1 space-y-2">
          {summary}
          {meta ? <div className="text-xs text-[var(--text-muted)]">{meta}</div> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] text-[var(--text-soft)]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </summary>
      <div className="border-t border-[var(--border-color)] px-4 py-4">
        {details}
      </div>
    </details>
  );
}
