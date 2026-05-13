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
    .filter(Boolean);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_95%,#020617)] px-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.55rem)] pt-2 shadow-[0_-12px_40px_rgba(2,8,23,0.42)] backdrop-blur-2xl md:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-around gap-1 rounded-[1.25rem] border border-white/5 bg-[color-mix(in_srgb,var(--surface-2)_82%,transparent)] px-1.5 py-1.5">
        {items.map((item) => (
          <Link
            key={`${item!.section}-${item!.href}`}
            href={item!.href}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[1rem] px-2 py-2 text-[10px] font-black transition ${
              isActivePath(pathname, item!.href)
                ? "bg-[var(--accent)] text-slate-950 shadow-[0_12px_24px_var(--accent-ring)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <NavIcon name={item!.icon} className="h-4.5 w-4.5" />
            <span className="compact-clamp-1 max-w-full">{item!.shortLabel ?? item!.label}</span>
          </Link>
        ))}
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
    <div className="fixed inset-0 z-50 md:hidden">
      <button
        type="button"
        aria-label="إغلاق القائمة"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />
      <div className="absolute inset-y-0 right-0 w-[min(86vw,21rem)] overflow-hidden rounded-l-[1.75rem] border-l border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_95%,#020617)] shadow-[0_28px_70px_rgba(2,8,23,0.44)]">
        {children}
      </div>
    </div>
  );
}

export function MobilePageTitle() {
  const pathname = usePathname();
  return <span>{getPageTitle(pathname)}</span>;
}
