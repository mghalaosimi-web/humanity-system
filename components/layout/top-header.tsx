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

function actionButtonClass(active = false) {
  return `grid h-9 w-9 place-items-center rounded-2xl border text-[var(--text-soft)] transition ${
    active
      ? "border-[var(--accent)]/55 bg-[var(--accent)]/15 text-[var(--accent)]"
      : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
  }`;
}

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
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  if (pathname === "/login") {
    return null;
  }

  const closeOverlays = () => {
    setShowNotifications(false);
    setShowProfileMenu(false);
    setShowQuickSettings(false);
  };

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
    closeOverlays();
    router.push("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_92%,#020617)] backdrop-blur-2xl">
        <div className="flex min-h-[4.5rem] items-center gap-2 px-3 sm:px-4 xl:px-8">
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                closeOverlays();
                onOpenMobileMenu();
              }}
              className={`${actionButtonClass()} md:hidden`}
              aria-label="فتح القائمة"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
            <div className="hidden md:block">
              <MgBrand compact subtitle="واجهة تشغيلية حديثة" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <UserAvatar
                name={user?.name ?? "ضيف"}
                imageUrl={user?.profileImageUrl ?? null}
                size="sm"
                className="shrink-0 shadow-none md:hidden"
              />
              <div className="min-w-0">
                <p className="truncate text-[10px] font-black uppercase tracking-[0.28em] text-[var(--text-muted)]">
                  M.GH.AL ERP
                </p>
                <h1 className="truncate text-sm font-black sm:text-base">{getPageTitle(pathname)}</h1>
              </div>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-1.5">
            <Link href="/reports" className={actionButtonClass()} aria-label="البحث والتقارير">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </Link>

            <button
              type="button"
              onClick={() => {
                setShowNotifications((current) => !current);
                setShowProfileMenu(false);
                setShowQuickSettings(false);
              }}
              className={actionButtonClass(showNotifications)}
              aria-label="الإشعارات"
            >
              <span className="relative">
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" />
                </svg>
                {unreadCount ? (
                  <span className="notification-badge absolute -left-2 -top-2 rounded-full bg-sky-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    {unreadCount}
                  </span>
                ) : null}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowQuickSettings((current) => !current);
                setShowNotifications(false);
                setShowProfileMenu(false);
              }}
              className={actionButtonClass(showQuickSettings)}
              aria-label="إعدادات الواجهة"
            >
              <NavIcon name="settings" className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((current) => !current);
                setShowNotifications(false);
                setShowQuickSettings(false);
              }}
              className="flex items-center gap-2 rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-2 py-1.5"
              aria-label="قائمة الحساب"
            >
              <UserAvatar
                name={user?.name ?? "ضيف"}
                imageUrl={user?.profileImageUrl ?? null}
                size="sm"
                className="shadow-none"
              />
              <div className="hidden max-w-[7rem] text-right md:block">
                <p className="truncate text-xs font-black">{user?.name ?? "ضيف"}</p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
              </div>
            </button>

            {showNotifications ? (
              <div className="mobile-sheet absolute left-0 top-[calc(100%+0.6rem)] z-50 w-[min(22rem,calc(100vw-1rem))] p-3">
                <div className="mb-2 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">الإشعارات</p>
                    <p className="text-[11px] text-[var(--text-muted)]">آخر التنبيهات المهمة داخل النظام</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-bold text-[var(--text-muted)]"
                  >
                    إغلاق
                  </button>
                </div>
                <div className="max-h-[min(56vh,22rem)] space-y-2 overflow-y-auto">
                  {latestItems.length ? (
                    latestItems.map((item) => (
                      <div key={item.id} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                            <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{item.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => markAsRead(item.id)}
                            className="rounded-lg border border-[var(--border-color)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)]"
                          >
                            تم
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[1rem] border border-dashed border-[var(--border-color)] p-4 text-center text-xs text-[var(--text-muted)]">
                      لا توجد إشعارات جديدة
                    </div>
                  )}
                </div>
                <Link
                  href="/activity"
                  onClick={() => setShowNotifications(false)}
                  className="mt-2 inline-flex text-xs font-bold text-[var(--accent)]"
                >
                  فتح السجلات
                </Link>
              </div>
            ) : null}

            {showProfileMenu ? (
              <div className="mobile-sheet absolute left-0 top-[calc(100%+0.6rem)] z-50 w-[min(18rem,calc(100vw-1rem))] p-3">
                <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-3">
                  <UserAvatar
                    name={user?.name ?? "ضيف"}
                    imageUrl={user?.profileImageUrl ?? null}
                    size="md"
                    className="shrink-0 shadow-none"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">{user?.name ?? "ضيف"}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">{user?.role ?? "غير مسجل"}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <Link href="/account-status" onClick={closeOverlays} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]">
                    <NavIcon name="users" className="h-4 w-4" />
                    حسابي
                  </Link>
                  <Link href="/settings" onClick={closeOverlays} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]">
                    <NavIcon name="settings" className="h-4 w-4" />
                    الإعدادات
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right text-sm font-bold text-rose-300 transition hover:bg-rose-500/10"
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
            ) : null}
          </div>
        </div>
      </header>

      {(showQuickSettings || showNotifications || showProfileMenu) ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[2px]"
          onClick={closeOverlays}
        />
      ) : null}

      {showQuickSettings ? (
        <div className="fixed inset-x-3 top-[5.1rem] z-50 md:inset-x-auto md:left-4 md:top-24" onClick={(event) => event.stopPropagation()}>
          <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
        </div>
      ) : null}
    </>
  );
}
