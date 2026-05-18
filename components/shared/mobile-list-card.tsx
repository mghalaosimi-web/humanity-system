"use client";

import type { MouseEvent, ReactNode } from "react";

type MobileListCardProps = {
  children?: ReactNode;
  summary?: ReactNode;
  details?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  leading?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  statusBadge?: ReactNode;
  trailing?: ReactNode;
  primaryAction?: ReactNode;
  moreActions?: ReactNode;
};

function stopToggle(event: MouseEvent<HTMLElement>) {
  event.stopPropagation();
  event.preventDefault();
}

export default function MobileListCard({
  children,
  summary,
  details,
  meta,
  actions,
  defaultOpen = false,
  className = "",
  leading,
  title,
  subtitle,
  statusBadge,
  trailing,
  primaryAction,
  moreActions,
}: MobileListCardProps) {
  const hasStructuredSummary = Boolean(leading || title || subtitle || statusBadge || primaryAction || moreActions || meta);
  
  const summaryContent = summary ?? (hasStructuredSummary ? (
    <div className="flex min-w-0 items-center gap-3">
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {title ? <div className="compact-clamp-1 text-xs font-black text-[var(--text-primary)]">{title}</div> : null}
            {subtitle ? (
              <div className="compact-clamp-1 mt-0.5 text-[10px] text-[var(--text-muted)]">{subtitle}</div>
            ) : null}
          </div>
          {statusBadge ? <div className="shrink-0 self-start sm:self-auto">{statusBadge}</div> : null}
        </div>
        {meta ? (
          <div className="mt-1 compact-clamp-1 text-[9px] font-bold text-[var(--text-soft)]">{meta}</div>
        ) : null}
      </div>
    </div>
  ) : null);

  const controls = actions ?? (
    <>
      {primaryAction ? <div onClick={stopToggle} className="shrink-0">{primaryAction}</div> : null}
      {moreActions ? <div onClick={stopToggle} className="shrink-0">{moreActions}</div> : null}
    </>
  );

  const arrow = trailing ?? (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--surface-3)] text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180 group-open:bg-[var(--accent)]/10 group-open:text-[var(--accent)]">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );

  if (!summaryContent && !details) {
    return (
      <article
        className={`overflow-hidden rounded-[1.25rem] border border-[var(--border-color)] backdrop-blur-sm bg-[var(--surface-2)] p-3 shadow-sm transition-colors hover:bg-[var(--surface-3)] ${className}`.trim()}
      >
        <div className="min-w-0">{children}</div>
      </article>
    );
  }

  return (
    <details
      className={`group overflow-hidden rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm transition-all open:border-[var(--accent)]/30 ${className}`.trim()}
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-3 min-h-[56px] marker:hidden hover:bg-[var(--surface-3)] active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/30 rounded-[0.9rem]">
        <div className="min-w-0 flex-1">{summaryContent}</div>
        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          {controls}
          {arrow}
        </div>
      </summary>
      <div className="border-t border-[var(--border-color)] backdrop-blur-sm bg-[var(--surface-1)]/80 p-3">
        <div className="min-w-0 space-y-2.5">{details ?? children}</div>
      </div>
    </details>
  );
}
