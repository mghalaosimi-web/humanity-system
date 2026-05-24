"use client";

import React from "react";

export function SkeletonPulse({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-slate-800/60 ring-1 ring-white/5 ${className}`}
    />
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-[1.5rem] border border-white/10 bg-slate-950/40 p-4 shadow-[0_12px_40px_rgba(2,8,23,0.2)]">
      <div className="mb-4 flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonPulse key={`header-${i}`} className="h-6 flex-1" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={`row-${r}`} className="flex gap-4 border-t border-white/5 pt-3">
            {Array.from({ length: cols }).map((_, c) => (
              <SkeletonPulse
                key={`cell-${r}-${c}`}
                className={`h-10 flex-1 ${c === 0 ? "h-12 rounded-2xl" : ""}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={`card-${i}`}
          className="rounded-[1.75rem] border border-white/10 bg-[#07111f]/90 p-5 shadow-[0_18px_48px_rgba(15,23,42,0.3)] space-y-4"
        >
          <div className="flex items-center gap-3">
            <SkeletonPulse className="h-12 w-12 rounded-2xl shrink-0" />
            <div className="flex-1 space-y-2">
              <SkeletonPulse className="h-4 w-2/3" />
              <SkeletonPulse className="h-3 w-1/2" />
            </div>
          </div>
          <div className="space-y-2 pt-2 border-t border-white/5">
            <SkeletonPulse className="h-4 w-full" />
            <SkeletonPulse className="h-4 w-5/6" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={`stat-${i}`}
          className="rounded-[1.25rem] border border-white/10 bg-slate-950/40 p-4 space-y-3"
        >
          <SkeletonPulse className="h-3 w-1/3" />
          <SkeletonPulse className="h-6 w-1/2" />
        </div>
      ))}
    </div>
  );
}
