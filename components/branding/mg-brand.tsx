"use client";

import Link from "next/link";

type MgBrandProps = {
  compact?: boolean;
  href?: string;
  subtitle?: string;
};

function Monogram() {
  return (
    <div className="relative grid h-12 w-12 shrink-0 place-items-center rounded-[18px] border border-[color:rgba(244,201,108,0.28)] bg-[linear-gradient(160deg,rgba(244,201,108,0.12),rgba(79,216,255,0.08)_48%,rgba(11,24,40,0.92))] shadow-[0_10px_30px_rgba(0,0,0,0.32)]">
      <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
        <defs>
          <linearGradient id="mgGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-gold)" />
            <stop offset="100%" stopColor="#fff1b8" />
          </linearGradient>
          <linearGradient id="mgCyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5EE7FF" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <path d="M12 46V18l10 16 10-16v28" fill="none" stroke="url(#mgGold)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M37 19h9a6 6 0 0 1 6 6v21" fill="none" stroke="url(#mgCyan)" strokeWidth="5" strokeLinecap="round" />
        <circle cx="47" cy="18" r="3" fill="url(#mgCyan)" />
      </svg>
      <span className="pointer-events-none absolute inset-0 rounded-[18px] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" />
    </div>
  );
}

export default function MgBrand({
  compact = false,
  href = "/",
  subtitle = "الإنسانية تجمعنا",
}: MgBrandProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-3">
      <Monogram />
      <div className={compact ? "hidden" : "block"}>
        <div className="text-[0.95rem] font-black tracking-[0.22em] text-[#F6D58A]">M.GH.AL ERP</div>
        <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{subtitle}</div>
      </div>
    </Link>
  );
}
