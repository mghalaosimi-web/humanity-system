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
  return `sidebar-text min-w-0 flex-1 transition-all duration-200 ${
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
      className={`relative flex h-full w-full flex-col overflow-hidden border-l border-[var(--border-color)] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface-1)_92%,transparent),color-mix(in_srgb,var(--surface-2)_96%,transparent))] backdrop-blur-2xl ${className}`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        title={collapsed ? "توسيع الشريط الجانبي" : "تصغير الشريط الجانبي"}
        aria-label={collapsed ? "توسيع القائمة" : "تصغير القائمة"}
        className="absolute left-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)] shadow-[0_12px_24px_var(--accent-ring)] transition hover:border-[var(--accent)]/40 hover:bg-[rgba(255,255,255,0.05)] hover:text-[var(--accent)]"
      >
        <svg viewBox="0 0 24 24" className="hidden h-4.5 w-4.5 md:block" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <svg viewBox="0 0 24 24" className="block h-4.5 w-4.5 md:hidden" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="relative border-b border-[var(--border-color)] px-4 pb-4 pt-5">
        <div className="pl-12">
          <MgBrand compact={collapsed} subtitle={collapsed ? undefined : "لوحة تشغيلية مضغوطة"} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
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

      <div className="border-t border-[var(--border-color)] px-3 py-3">
        <div
          className={`rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3 ${
            collapsed ? "flex justify-center" : "space-y-3"
          }`}
        >
          {collapsed ? (
            <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl ?? null} size="sm" className="shadow-none" />
          ) : (
            <>
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={user?.name ?? "ضيف"}
                  imageUrl={user?.profileImageUrl ?? null}
                  size="sm"
                  className="shadow-none"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">{user?.name ?? "ضيف"}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200 transition hover:bg-rose-500/15"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M14 8l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18 12H9" strokeLinecap="round" />
                  <path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" strokeLinecap="round" />
                </svg>
                تسجيل الخروج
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
        className={`sidebar-text px-3 text-[11px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)] transition-all duration-200 ${
          collapsed ? "pointer-events-none w-0 opacity-0" : "w-auto opacity-100"
        }`}
      >
        {group.title}
      </p>
      <div className="mt-2 space-y-1.5">
        {group.items.map((item) => {
          const active = isActivePath(pathname, item.href);
          const itemKey = `${item.section}-${item.href}`;

          return (
            <Link
              key={itemKey}
              href={item.href}
              onClick={onNavigate}
              className={`group relative flex items-center gap-3 overflow-visible rounded-[1.15rem] border-r-[3px] px-3 py-2.5 transition ${
                active
                  ? "border-r-[#00d4ff] bg-[linear-gradient(135deg,var(--accent),color-mix(in_srgb,var(--accent-strong)_82%,#ffffff_18%))] text-slate-950 shadow-[0_18px_40px_var(--accent-ring)]"
                  : "border-r-transparent text-[var(--text-soft)] hover:bg-[rgba(255,255,255,0.05)] hover:text-[var(--text-primary)]"
              } ${collapsed ? "justify-center px-2.5" : ""}`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-2xl border transition ${
                  active
                    ? "border-white/20 bg-white/20"
                    : "border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-muted)] group-hover:text-[var(--accent)]"
                }`}
              >
                <NavIcon name={item.icon} className="h-4 w-4" />
              </span>

              <span className={labelClass(collapsed)}>
                <span className="block truncate text-sm font-black">{item.label}</span>
              </span>

              {collapsed ? (
                <span className="pointer-events-none absolute right-full top-1/2 z-30 mr-3 -translate-y-1/2 whitespace-nowrap rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] opacity-0 shadow-[var(--panel-shadow)] transition-opacity duration-150 group-hover:opacity-100">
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
