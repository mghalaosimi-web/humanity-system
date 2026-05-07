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
    .map((section) => {
      const config = navigationGroups.flatMap((group) => group.items).find((item) => item.section === section);
      return config;
    })
    .filter(Boolean);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_96%,transparent)] px-3 py-2 backdrop-blur-2xl md:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-around gap-2">
        {items.map((item) => (
          <Link
            key={`${item!.section}-${item!.href}`}
            href={item!.href}
            className={`flex min-w-[4.5rem] flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs font-black transition ${
              isActivePath(pathname, item!.href)
                ? "bg-[var(--accent)] text-slate-950 shadow-[0_14px_30px_var(--accent-ring)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            <NavIcon name={item!.icon} className="h-5 w-5" />
            <span>{item!.shortLabel ?? item!.label}</span>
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
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
      />
      <div className="absolute inset-y-0 right-0 w-[min(88vw,22rem)] bg-[var(--app-bg)] shadow-[0_28px_70px_rgba(2,8,23,0.44)]">
        {children}
      </div>
    </div>
  );
}

export function MobilePageTitle() {
  const pathname = usePathname();
  return <span>{getPageTitle(pathname)}</span>;
}
