"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import { type NavigationGroup, navigationGroups } from "@/config/navigation";
import NavIcon from "@/components/layout/nav-icon";
import UserAvatar from "@/components/shared/user-avatar";
import { logoutSession } from "@/lib/api-client";
import { canAccessSection } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuthSession } from "@/types/auth";

type SidebarProps = {
  user: AuthSession | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onResetLayout?: () => void;
  onNavigate?: () => void;
  className?: string;
};

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function filterGroups(user: AuthSession | null) {
  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        user
          ? canAccessSection(
              user.role,
              item.section,
              user.permissions ?? [],
              user.allowedModules ?? [],
            )
          : item.section === "dashboard",
      ),
    }))
    .filter((group) => group.items.length > 0);
}

function labelClass(collapsed: boolean) {
  return `sidebar-text min-w-0 flex-1 transition-all duration-300 ${
    collapsed ? "pointer-events-none w-0 opacity-0" : "w-auto opacity-100"
  }`;
}

export default function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  onNavigate,
  className = "",
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { refresh } = useCurrentUser();
  const groups = filterGroups(user);

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {
      // ignore
    }

    await refresh();
    onNavigate?.();
    router.push("/login");
  };

  return (
    <aside
      dir="rtl"
      className={`relative flex h-full w-full flex-col overflow-hidden border-l border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_96%,#020617)] backdrop-blur-3xl shadow-[20px_0_60px_rgba(0,0,0,0.1)] transition-all ${className}`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        title={collapsed ? "توسيع الشريط الجانبي" : "تصغير الشريط الجانبي"}
        className="absolute left-3 top-3.5 z-20 grid h-8 w-8 place-items-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)] md:flex md:h-8 md:w-8"
      >
        <svg viewBox="0 0 24 24" className="hidden h-4 w-4 md:block" fill="none" stroke="currentColor" strokeWidth="2">
          <path d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <svg viewBox="0 0 24 24" className="block h-4 w-4 md:hidden" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="relative border-b border-[var(--border-color)] px-4 pb-3 pt-4">
        <div className="pl-10 md:pl-10">
          <MgBrand compact={collapsed} subtitle={collapsed ? undefined : "M.GH.AL ERP"} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar px-2 py-3 md:px-2 md:py-4">
        <div className="space-y-4">
          {groups.map((group) => (
            <SidebarGroup
              key={group.id}
              group={group}
              pathname={pathname}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--border-color)] px-2 py-2 md:px-2 md:py-2 bg-[var(--surface-1)]">
        <div className={`rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-1.5 md:p-2 ${collapsed ? "flex justify-center" : "flex flex-col gap-2"}`}>
          {collapsed ? (
            <button onClick={() => void handleLogout()} className="block" title="تسجيل الخروج">
              <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl ?? null} size="sm" rounded="full" className="shadow-none border border-[var(--border-color)] opacity-70 hover:opacity-100" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2 px-1">
                <UserAvatar
                  name={user?.name ?? "ضيف"}
                  imageUrl={user?.profileImageUrl ?? null}
                  size="sm"
                  rounded="full"
                  className="shrink-0 shadow-none border border-[var(--border-color)]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-black text-[var(--text-primary)]">{user?.name ?? "ضيف"}</p>
                  <p className="truncate text-[9px] font-bold text-[var(--accent)]">{user?.role ?? "غير مسجل"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/10 px-2 py-1.5 text-[11px] font-black text-rose-400 transition hover:bg-rose-500/20"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 8l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18 12H9" strokeLinecap="round" />
                  <path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" strokeLinecap="round" />
                </svg>
                خروج من النظام
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

function SidebarGroup({
  group,
  pathname,
  collapsed,
  onNavigate,
}: {
  group: NavigationGroup;
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <section>
      <p
        className={`sidebar-text px-3 text-[9px] font-black uppercase tracking-wider text-[var(--text-muted)] transition-all duration-300 ${
          collapsed ? "pointer-events-none w-0 opacity-0 h-0 m-0" : "w-auto opacity-100 mb-1.5"
        }`}
      >
        {group.title}
      </p>
      <div className="space-y-0.5">
        {group.items.map((item) => {
          const active = isActivePath(pathname, item.href);
          const itemKey = `${item.section}-${item.href}`;

          return (
            <Link
              key={itemKey}
              href={item.href}
              onClick={onNavigate}
              className={`group relative flex items-center gap-2.5 overflow-visible rounded-xl px-2 py-1.5 transition-all ${
                active
                  ? "bg-[var(--accent)]/15 text-[var(--accent)] font-black"
                  : "text-[var(--text-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] font-bold"
              } ${collapsed ? "justify-center px-1" : ""}`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-all duration-200 ${
                  active
                    ? "bg-[var(--accent)] text-[var(--app-bg)] shadow-[0_4px_12px_var(--accent-ring)]"
                    : "text-[var(--text-muted)] group-hover:bg-[var(--surface-3)] group-hover:text-[var(--text-primary)]"
                }`}
              >
                <NavIcon name={item.icon} className="h-4 w-4" />
              </span>

              <span className={labelClass(collapsed)}>
                <span className="block truncate text-xs">{item.label}</span>
              </span>

              {collapsed ? (
                <span className="pointer-events-none absolute right-[110%] top-1/2 z-[100] -translate-y-1/2 whitespace-nowrap rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-black text-[var(--text-primary)] opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100">
                  {item.label}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
