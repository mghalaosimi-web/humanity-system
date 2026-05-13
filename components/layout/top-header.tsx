"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import NavIcon from "@/components/layout/nav-icon";
import UserAvatar from "@/components/shared/user-avatar";
import { getPageTitle } from "@/config/navigation";
import { useNotifications } from "@/hooks/use-notifications";
import { logoutSession } from "@/lib/api-client";
import { addAuditEntry } from "@/lib/audit";
import { useCurrentUser } from "@/providers/current-user-provider";

const TopNavQuickSettings = dynamic(() => import("@/components/layout/top-nav-quick-settings"));

export default function TopHeader({
  onOpenMobileMenu,
}: {
  onOpenMobileMenu: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const { latestItems, unreadCount, markAsRead } = useNotifications();
  const [showQuickSettings, setShowQuickSettings] = useState(false);

  if (pathname === "/login") {
    return null;
  }

  const handleLogout = async () => {
    addAuditEntry({
      action: "خروج",
      module: "الجلسة",
      actor: user,
      details: "تسجيل خروج من النظام.",
    });

    try {
      await logoutSession();
    } catch {
      // ignore
    }

    await refresh();
    router.push("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_88%,transparent)] backdrop-blur-2xl">
        <div className="flex min-h-[5.5rem] items-center justify-between gap-3 px-4 sm:px-6 xl:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)] md:hidden"
              aria-label="فتح القائمة"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
            <div className="hidden md:block">
              <MgBrand compact subtitle="واجهة تشغيلية حديثة" />
            </div>
          </div>

          <div className="min-w-0 flex-1 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--text-muted)]">M.GH.AL ERP</p>
            <h1 className="truncate text-lg font-black sm:text-2xl">{getPageTitle(pathname)}</h1>
          </div>

          <div className="flex items-center gap-2">
            <details className="relative">
              <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]">
                <span className="relative">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" />
                  </svg>
                  {unreadCount ? (
                    <span className="notification-badge absolute -left-2 -top-2 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                      {unreadCount}
                    </span>
                  ) : null}
                </span>
              </summary>
              <div className="absolute left-0 mt-3 w-[min(24rem,calc(100vw-1rem))] rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-2xl">
                <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
                  <div>
                    <p className="font-black">الإشعارات</p>
                    <p className="text-xs text-[var(--text-muted)]">آخر التنبيهات المهمة داخل النظام</p>
                  </div>
                  <Link href="/activity" className="text-xs font-bold text-[var(--accent)]">
                    السجلات
                  </Link>
                </div>
                <div className="max-h-[22rem] space-y-3 overflow-y-auto">
                  {latestItems.length ? (
                    latestItems.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-black">{item.title}</p>
                            <p className="mt-1 text-xs leading-6 text-[var(--text-muted)]">{item.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => markAsRead(item.id)}
                            className="rounded-xl border border-[var(--border-color)] px-2 py-1 text-[11px] font-bold text-[var(--text-muted)]"
                          >
                            تم
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-center text-sm text-[var(--text-muted)]">
                      لا توجد إشعارات جديدة
                    </div>
                  )}
                </div>
              </div>
            </details>

            <button
              type="button"
              onClick={() => setShowQuickSettings((current) => !current)}
              className="grid h-11 w-11 place-items-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-soft)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
              aria-label="إعدادات الواجهة"
            >
              <NavIcon name="settings" />
            </button>

            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2">
                <UserAvatar
                  name={user?.name ?? "ضيف"}
                  imageUrl={user?.profileImageUrl ?? null}
                  size="sm"
                  className="shadow-none"
                />
                <div className="hidden text-right md:block">
                  <p className="max-w-[9rem] truncate text-sm font-black">{user?.name ?? "ضيف"}</p>
                  <p className="text-xs text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
                </div>
              </summary>
              <div className="absolute left-0 mt-3 w-64 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-2xl">
                <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-3">
                  <UserAvatar
                    name={user?.name ?? "ضيف"}
                    imageUrl={user?.profileImageUrl ?? null}
                    size="md"
                    className="shrink-0 shadow-none"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-black">{user?.name ?? "ضيف"}</p>
                    <p className="truncate text-sm text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  <Link href="/account-status" className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]">
                    <NavIcon name="users" className="h-4 w-4" />
                    حسابي
                  </Link>
                  <Link href="/settings" className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]">
                    <NavIcon name="settings" className="h-4 w-4" />
                    الإعدادات
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-right text-sm font-bold text-rose-300 transition hover:bg-rose-500/10"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M14 8l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M18 12H9" strokeLinecap="round" />
                      <path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" strokeLinecap="round" />
                    </svg>
                    تسجيل الخروج
                  </button>
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      {showQuickSettings ? (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" onClick={() => setShowQuickSettings(false)}>
          <div className="absolute left-4 top-24" onClick={(event) => event.stopPropagation()}>
            <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
          </div>
        </div>
      ) : null}
    </>
  );
}
