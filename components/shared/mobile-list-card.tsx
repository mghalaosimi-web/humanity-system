"use client";

import type { MouseEvent, ReactNode } from "react";

export interface MobileListCardMetric {
  label: string;
  value: string | number;
  highlighted?: boolean;
}

export type MobileListCardProps = {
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
  
  // Custom design extension props
  icon?: ReactNode;
  status?: {
    text: string;
    type: "success" | "warning" | "danger" | "info" | "neutral";
  } | null;
  metrics?: MobileListCardMetric[];
  onClick?: () => void;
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
  icon,
  status,
  metrics,
  onClick,
}: MobileListCardProps) {
  // Map status types to Arabic-premium theme-friendly colors if using new format
  const statusColorMap = {
    success: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
    danger: "bg-rose-500/10 text-rose-400 border border-rose-500/20",
    info: "bg-sky-500/10 text-sky-400 border border-sky-500/20",
    neutral: "bg-slate-500/10 text-slate-400 border border-slate-500/20",
  };

  const hasStructuredSummary = Boolean(leading || title || subtitle || statusBadge || primaryAction || moreActions || meta || icon || status);
  
  const summaryContent = summary ?? (hasStructuredSummary ? (
    <div className="flex min-w-0 items-center gap-3">
      {icon ? (
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800/60 border border-slate-700/50 text-slate-300">
          {icon}
        </div>
      ) : leading ? (
        <div className="shrink-0">{leading}</div>
      ) : null}
      
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {title ? <div className="compact-clamp-1 text-sm font-black text-slate-100">{title}</div> : null}
            {subtitle ? (
              <div className="compact-clamp-1 mt-0.5 text-xs text-slate-400">{subtitle}</div>
            ) : null}
          </div>
          {status ? (
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium tracking-wide ${statusColorMap[status.type]}`}>
              {status.text}
            </span>
          ) : statusBadge ? (
            <div className="shrink-0 self-start sm:self-auto">{statusBadge}</div>
          ) : null}
        </div>
        {meta ? (
          <div className="mt-1 compact-clamp-1 text-[10px] font-bold text-slate-500">{meta}</div>
        ) : null}
      </div>
    </div>
  ) : null);

  const controls = actions ?? (
    <>
      {primaryAction ? <div onClick={stopToggle} className="shrink-0 pointer-events-auto relative z-10">{primaryAction}</div> : null}
      {moreActions ? <div onClick={stopToggle} className="shrink-0 pointer-events-auto relative z-10">{moreActions}</div> : null}
    </>
  );

  const arrow = trailing ?? (details || children ? (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-800/60 border border-slate-700/50 text-slate-400 transition-transform duration-200 group-open:rotate-180 group-open:bg-blue-500/10 group-open:text-blue-400">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  ) : null);

  const detailsContent = details ?? children;

  // Render static card if there are no details or children, or if onClick is defined
  if (!detailsContent) {
    return (
      <article
        onClick={onClick}
        className={`w-full rounded-2xl bg-slate-900/40 backdrop-blur-md border border-slate-800/80 p-5 flex flex-col gap-4 transition-all duration-300 ${
          onClick ? "cursor-pointer hover:border-blue-500/30 hover:bg-slate-900/60 active:scale-[0.99]" : ""
        } ${className}`.trim()}
        dir="rtl"
      >
        <div className="min-w-0 flex-1 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">{summaryContent || children}</div>
          {controls && <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>{controls}</div>}
        </div>
        
        {metrics && metrics.length > 0 && (
          <div className="grid grid-cols-2 gap-3 py-3 px-4 rounded-xl bg-slate-950/40 border border-slate-900/50">
            {metrics.map((metric, index) => (
              <div key={index} className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                  {metric.label}
                </span>
                <span className={`text-sm font-semibold ${metric.highlighted ? "text-blue-400" : "text-slate-200"}`}>
                  {metric.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  }

  return (
    <details
      className={`group overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 backdrop-blur-md shadow-sm transition-all open:border-blue-500/30 ${className}`.trim()}
      open={defaultOpen}
      dir="rtl"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 min-h-[56px] marker:hidden hover:bg-slate-900/60 active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 rounded-t-2xl">
        <div className="min-w-0 flex-1">{summaryContent}</div>
        <div className="flex shrink-0 items-center gap-2">
          {controls}
          {arrow}
        </div>
      </summary>
      <div className="border-t border-slate-800/50 bg-slate-950/40 p-5">
        <div className="min-w-0 space-y-4">
          {metrics && metrics.length > 0 && (
            <div className="grid grid-cols-2 gap-3 py-3 px-4 rounded-xl bg-slate-950/40 border border-slate-900/50">
              {metrics.map((metric, index) => (
                <div key={index} className="flex flex-col gap-1">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                    {metric.label}
                  </span>
                  <span className={`text-sm font-semibold ${metric.highlighted ? "text-blue-400" : "text-slate-200"}`}>
                    {metric.value}
                  </span>
                </div>
              ))}
            </div>
          )}
          {detailsContent}
        </div>
      </div>
    </details>
  );
}

export { MobileListCard };
