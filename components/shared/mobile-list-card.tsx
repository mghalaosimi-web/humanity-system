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
    <div className="flex min-w-0 items-start gap-3">
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {title ? <div className="compact-clamp-1 text-sm font-black text-white">{title}</div> : null}
            {subtitle ? (
              <div className="compact-clamp-2 text-[11px] leading-5 text-[var(--text-muted)]">{subtitle}</div>
            ) : null}
          </div>
          {statusBadge ? <div className="shrink-0">{statusBadge}</div> : null}
        </div>
        {meta ? (
          <div className="compact-clamp-2 text-[11px] leading-5 text-[var(--text-muted)]">{meta}</div>
        ) : null}
      </div>
    </div>
  ) : null);
  const controls = actions ?? (
    <>
      {primaryAction ? <div onClick={stopToggle}>{primaryAction}</div> : null}
      {moreActions ? <div onClick={stopToggle}>{moreActions}</div> : null}
    </>
  );
  const arrow = trailing ?? (
    <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] text-[var(--text-soft)] transition-transform duration-200 group-open:rotate-180">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );

  if (!summaryContent && !details) {
    return (
      <article
        className={`overflow-hidden rounded-[1.2rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-2)_88%,black)] p-3 shadow-[var(--panel-shadow)] lg:hidden ${className}`.trim()}
      >
        <div className="min-w-0">{children}</div>
      </article>
    );
  }

  return (
    <details
      className={`group overflow-hidden rounded-[1.2rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-2)_90%,black)] shadow-[var(--panel-shadow)] lg:hidden ${className}`.trim()}
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3 marker:hidden">
        <div className="min-w-0 flex-1">{summaryContent}</div>
        <div className="flex shrink-0 items-center gap-2">
          {controls}
          {arrow}
        </div>
      </summary>
      <div className="border-t border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_55%,black)] px-3 py-3">
        <div className="min-w-0 space-y-3">{details ?? children}</div>
      </div>
    </details>
  );
}
