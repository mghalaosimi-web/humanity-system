"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import NavIcon from "@/components/layout/nav-icon";
import { type NavigationGroup, navigationGroups } from "@/config/navigation";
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
          ? canAccessSection(user.role, item.section, user.permissions ?? [], user.allowedModules ?? [])
          : item.section === "dashboard",
      ),
    }))
    .filter((group) => group.items.length > 0);
}

function labelClass(collapsed: boolean) {
  return `min-w-0 flex-1 transition-all duration-300 ${collapsed ? "pointer-events-none w-0 opacity-0" : "opacity-100"}`;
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
      className={`relative flex h-full w-full flex-col overflow-hidden border-l border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.96),rgba(7,16,28,0.98))] backdrop-blur-3xl ${className}`}
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        title={collapsed ? "توسيع القائمة" : "طي القائمة"}
        className="absolute left-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-[var(--text-muted)]"
      >
        <svg viewBox="0 0 24 24" className="hidden h-4 w-4 md:block" fill="none" stroke="currentColor" strokeWidth="2">
          <path d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <svg viewBox="0 0 24 24" className="h-4 w-4 md:hidden" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 18 18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="border-b border-white/10 px-4 pb-4 pt-5">
        <div className="pl-10">
          <MgBrand compact={collapsed} />
        </div>
      </div>

      <div className="no-scrollbar flex-1 overflow-y-auto px-2 py-3">
        <div className="space-y-4">
          {groups.map((group) => (
            <SidebarGroup key={group.id} group={group} pathname={pathname} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      </div>

      <div className="border-t border-white/10 bg-black/10 p-2">
        <div className={`rounded-[1.2rem] border border-white/10 bg-white/[0.03] p-2 ${collapsed ? "flex justify-center" : "space-y-3"}`}>
          {collapsed ? (
            <button onClick={() => void handleLogout()} title="تسجيل الخروج" className="block">
              <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl ?? null} size="sm" rounded="full" className="border border-white/10 shadow-none" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl ?? null} size="sm" rounded="full" className="border border-white/10 shadow-none" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{user?.name ?? "ضيف"}</p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-[1rem] border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-black text-rose-300"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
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
      <p className={`px-3 text-[10px] font-black tracking-[0.16em] text-[var(--text-muted)] ${collapsed ? "h-0 overflow-hidden opacity-0" : "mb-1.5 opacity-100"}`}>
        {group.title}
      </p>
      <div className="space-y-1">
        {group.items.map((item) => {
          const active = isActivePath(pathname, item.href);
          const itemKey = `${item.section}-${item.href}`;

          return (
            <Link
              key={itemKey}
              href={item.href}
              onClick={onNavigate}
              className={`group relative flex items-center gap-2.5 rounded-[1rem] px-2.5 py-2 transition-all ${
                active ? "bg-[var(--accent)]/12 text-[var(--accent)]" : "text-[var(--text-soft)] hover:bg-white/[0.04]"
              } ${collapsed ? "justify-center px-1.5" : ""}`}
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[0.95rem] ${active ? "bg-[var(--accent)]/16 shadow-[0_0_20px_var(--accent-ring)]" : "bg-white/[0.04]"}`}>
                <NavIcon name={item.icon} className="h-4 w-4" />
              </span>
              <span className={labelClass(collapsed)}>
                <span className="block truncate text-sm font-bold">{item.label}</span>
              </span>
              {active ? <span className="absolute inset-y-2 right-0 w-1 rounded-full bg-[var(--accent)]" /> : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
