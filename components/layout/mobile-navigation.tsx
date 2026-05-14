"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TEXT = {
  reports: "التقارير",
  finance: "المالية",
  home: "الرئيسية",
  patients: "المرضى",
  more: "المزيد",
  closeMenu: "إغلاق القائمة",
} as const;

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const mobileNavItems = [
  { href: "/", label: TEXT.home, icon: "home" },
  { href: "/patients", label: TEXT.patients, icon: "patients" },
  { href: "/finance", label: TEXT.finance, icon: "finance" },
  { href: "/reports", label: TEXT.reports, icon: "reports" },
  { href: "/activity", label: TEXT.more, icon: "more" },
] as const;

function NavGlyph({ icon, active }: { icon: (typeof mobileNavItems)[number]["icon"]; active: boolean }) {
  const className = `h-[1.15rem] w-[1.15rem] ${active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`;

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
    <nav className="floating-mobile-nav md:hidden">
      <div className="floating-mobile-nav__inner">
        {mobileNavItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className="relative flex h-[4.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[1rem]">
              {active ? <span className="absolute inset-x-2 top-0.5 h-[2px] rounded-full bg-[var(--accent)] shadow-[0_0_16px_var(--accent-ring)]" /> : null}
              <span className={`grid h-9 w-9 place-items-center rounded-full ${active ? "bg-[var(--accent)]/12 shadow-[0_0_18px_var(--accent-ring)]" : ""}`}>
                <NavGlyph icon={item.icon} active={active} />
              </span>
              <span className={`text-[10px] font-black ${active ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}>{item.label}</span>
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
      <button type="button" aria-label={TEXT.closeMenu} onClick={onClose} className="absolute inset-0 bg-[#020817]/70 backdrop-blur-sm" />
      <div className="absolute inset-y-0 right-0 flex w-[min(84vw,20rem)] flex-col overflow-hidden rounded-l-[1.8rem] border-l border-white/10 bg-[linear-gradient(180deg,rgba(9,19,34,0.98),rgba(7,16,28,0.98))] shadow-[0_28px_80px_rgba(0,0,0,0.58)]">
        {children}
      </div>
    </div>
  );
}

export function MobilePageTitle() {
  return null;
}
