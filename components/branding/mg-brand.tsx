"use client";

import Link from "next/link";

type MgBrandProps = {
  compact?: boolean;
  href?: string;
  subtitle?: string;
};

function HexMark() {
  return (
    <div className="brand-hex relative grid h-12 w-12 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="mgBrandGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5B942" />
            <stop offset="100%" stopColor="#FFD700" />
          </linearGradient>
        </defs>
        <polygon
          points="50,6 84,25 84,75 50,94 16,75 16,25"
          fill="rgba(7,17,31,0.92)"
          stroke="url(#mgBrandGold)"
          strokeWidth="4"
        />
        <path
          d="M26 68V30l12 18 12-18v38"
          fill="none"
          stroke="url(#mgBrandGold)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="76" cy="30" r="3" fill="#F5B942" opacity="0.95" />
        <path d="M71 35l-8 8" stroke="#F5B942" strokeWidth="2" opacity="0.55" />
      </svg>
    </div>
  );
}

export default function MgBrand({
  compact = false,
  href = "/",
  subtitle = "نظام إدارة المؤسسة الإنسانية",
}: MgBrandProps) {
  return (
    <Link href={href} className="mg-brand group inline-flex items-center gap-3">
      <HexMark />
      <div className={`min-w-0 ${compact ? "hidden" : "block"}`}>
        <div className="mg-brand-title truncate text-base font-black tracking-[0.18em] text-[#f7e4a8]">
          M.GH.AL
        </div>
        <div className="truncate text-xs text-[var(--text-muted)]">{subtitle}</div>
      </div>
    </Link>
  );
}
