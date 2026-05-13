"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  getPageTitle,
  mobilePrimarySections,
  navigationGroups,
} from "@/config/navigation";
import NavIcon from "@/components/layout/nav-icon";
import { canAccessSection } from "@/lib/permissions";
import type { AuthSession } from "@/types/auth";

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileBottomNav({ user }: { user: AuthSession | null }) {
  const pathname = usePathname();

  const items = mobilePrimarySections
    .filter((section) =>
      user
        ? canAccessSection(
            user.role,
            section,
            user.permissions ?? [],
            user.allowedModules ?? [],
          )
        : section === "dashboard",
    )
    .map((section) => navigationGroups.flatMap((group) => group.items).find((item) => item.section === section))
    .filter(Boolean)
    .slice(0, 5); // Ensure maximum 5 items

  return (
    <nav className="fixed inset-x-0 bottom-0 z-[60] border-t border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_98%,#020617)] px-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] pt-2 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] backdrop-blur-3xl md:hidden">
      <div className="mx-auto flex h-14 max-w-sm items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-1">
        {items.map((item) => {
          const active = isActivePath(pathname, item!.href);
          return (
            <Link
              key={`${item!.section}-${item!.href}`}
              href={item!.href}
              className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10px]"
            >
              {active && (
                <span className="absolute -top-1 left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-sky-400 shadow-[0_2px_8px_rgba(56,189,248,0.8)]" />
              )}
              
              <div
                className={`grid h-8 w-8 place-items-center rounded-xl transition-all duration-300 ${
                  active
                    ? "text-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                    : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                }`}
              >
                <NavIcon name={item!.icon} className="h-5 w-5" />
              </div>
              <span
                className={`compact-clamp-1 max-w-full font-black transition-colors ${
                  active ? "text-sky-400" : "text-[var(--text-muted)]"
                }`}
              >
                {item!.shortLabel ?? item!.label}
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
        aria-label="إغلاق القائمة"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />
      <div className="absolute inset-y-0 right-0 flex w-[min(80vw,20rem)] flex-col overflow-hidden rounded-l-[1.75rem] border-l border-[var(--border-color)] shadow-[0_28px_80px_rgba(0,0,0,0.6)] transition-transform duration-300">
        {children}
      </div>
    </div>
  );
}

export function MobilePageTitle() {
  const pathname = usePathname();
  return <span>{getPageTitle(pathname)}</span>;
}
