"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TEXT = {
  reports: "\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631",
  finance: "\u0627\u0644\u0645\u0627\u0644\u064a\u0629",
  home: "\u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629",
  patients: "\u0627\u0644\u0645\u0631\u0636\u0649",
  more: "\u0627\u0644\u0645\u0632\u064a\u062f",
  closeMenu: "\u0625\u063a\u0644\u0627\u0642\u0020\u0627\u0644\u0642\u0627\u0626\u0645\u0629",
} as const;

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const mobileNavItems = [
  { href: "/reports", label: TEXT.reports, icon: "reports" },
  { href: "/finance", label: TEXT.finance, icon: "finance" },
  { href: "/", label: TEXT.home, icon: "home" },
  { href: "/patients", label: TEXT.patients, icon: "patients" },
  { href: "/activity", label: TEXT.more, icon: "more" },
] as const;

function NavGlyph({ icon, active }: { icon: (typeof mobileNavItems)[number]["icon"]; active: boolean }) {
  const className = `h-5 w-5 ${active ? "text-sky-400" : "text-[var(--text-muted)]"}`;

  if (icon === "home") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="m3 11 9-7 9 7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 10.5V20h14v-9.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (icon === "finance") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M6 18V9" strokeLinecap="round" />
        <path d="M12 18V5" strokeLinecap="round" />
        <path d="M18 18v-7" strokeLinecap="round" />
      </svg>
    );
  }

  if (icon === "reports") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 3v6h6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (icon === "patients") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="9" cy="8" r="3" />
        <path d="M3 19a6 6 0 0 1 12 0" strokeLinecap="round" />
        <path d="M18 8a2.5 2.5 0 1 1 0 5" strokeLinecap="round" />
        <path d="M19.5 18a4.5 4.5 0 0 0-2.5-4" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(64,110,170,0.18)] bg-[rgba(5,13,24,0.92)] px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.55rem)] pt-2 backdrop-blur-3xl md:hidden">
      <div className="mx-auto flex h-[4.6rem] max-w-[30rem] items-center justify-between rounded-[1.45rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(9,18,33,0.96),rgba(6,17,31,0.98))] px-2 shadow-[0_-12px_32px_rgba(0,0,0,0.35)]">
        {mobileNavItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1"
            >
              <span
                className={`absolute inset-x-3 top-1 h-[2px] rounded-full transition ${
                  active ? "bg-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.8)]" : "bg-transparent"
                }`}
              />
              <span
                className={`grid h-9 w-9 place-items-center rounded-full transition ${
                  active ? "bg-sky-400/12 shadow-[0_0_18px_rgba(56,189,248,0.16)]" : ""
                }`}
              >
                <NavGlyph icon={item.icon} active={active} />
              </span>
              <span className={`text-[10px] font-black ${active ? "text-sky-400" : "text-[var(--text-muted)]"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileMenuSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] md:hidden">
      <button
        type="button"
        aria-label={TEXT.closeMenu}
        onClick={onClose}
        className="absolute inset-0 bg-[#020817]/60 backdrop-blur-sm"
      />
      <div className="absolute inset-y-0 right-0 flex w-[min(82vw,20rem)] flex-col overflow-hidden rounded-l-[1.75rem] border-l border-[rgba(64,110,170,0.18)] bg-[linear-gradient(180deg,rgba(8,17,31,0.98),rgba(5,13,24,0.98))] shadow-[0_28px_80px_rgba(0,0,0,0.58)]">
        {children}
      </div>
    </div>
  );
}

export function MobilePageTitle() {
  return null;
}
