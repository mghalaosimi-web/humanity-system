"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import UserAvatar from "@/components/shared/user-avatar";
import ThemeToggle from "@/components/theme/theme-toggle";
import { useNotifications } from "@/hooks/use-notifications";
import { logoutSession } from "@/lib/api-client";
import { SECTION_LABELS, SECTION_PATHS, getAllowedSections } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { ACCOUNT_STATUSES } from "@/types/auth";

type TopNavProps = {
  placement: "top" | "bottom";
  visible: boolean;
  positionClass: string;
};

export default function TopNav({ placement, visible, positionClass }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const [showNotifications, setShowNotifications] = useState(false);
  const { latestItems: notifications, unreadCount, markAsRead, removeNotification } =
    useNotifications();

  if (pathname === "/login") {
    return null;
  }

  const isOperationalUser =
    !!user &&
    user.accountStatus === ACCOUNT_STATUSES[3] &&
    user.phoneVerified &&
    user.firstLoginCompleted &&
    !user.mustChangePassword;

  const sections = isOperationalUser
    ? getAllowedSections(user.role, user.permissions ?? [], user.allowedModules ?? [])
    : [];

  const headerToneClass =
    placement === "bottom"
      ? "rounded-t-[2rem] border-t border-[var(--border-color)]"
      : "rounded-b-[2rem] border-b border-[var(--border-color)]";

  const visibilityClass = visible
    ? "translate-y-0 opacity-100"
    : placement === "bottom"
      ? "translate-y-[120%] opacity-0"
      : "-translate-y-[120%] opacity-0";

  const handleLogout = async () => {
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
      <header className={`${positionClass} z-50 transition-transform duration-300 ${visibilityClass}`}>
        <div
          className={`mx-auto w-[min(100%-1rem,92rem)] ${headerToneClass} border bg-[color-mix(in_srgb,var(--app-bg)_78%,transparent)] px-3 py-3 shadow-[var(--panel-shadow)] backdrop-blur-2xl sm:px-5`}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-3">
                <MgBrand compact subtitle="منصة تشغيل مؤسسية مترابطة" />
                <span className="hidden rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1 text-xs font-black text-[var(--text-muted)] md:inline-flex">
                  M.GH.AL ERP
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ThemeToggle />

                <details className="relative">
                  <summary
                    onClick={(event) => {
                      event.preventDefault();
                      setShowNotifications((current) => !current);
                    }}
                    className="flex cursor-pointer list-none items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm font-bold"
                  >
                    الإشعارات
                    {unreadCount ? (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </summary>

                  {showNotifications ? (
                    <div className="absolute left-0 mt-3 w-[min(26rem,calc(100vw-1rem))] rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-2xl backdrop-blur-xl">
                      <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
                        <div>
                          <p className="text-sm font-black">آخر الإشعارات</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            افتح الإشعار المرتبط أو علّمه كمقروء.
                          </p>
                        </div>
                        <Link
                          href="/notifications"
                          onClick={() => setShowNotifications(false)}
                          className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                        >
                          فتح المركز
                        </Link>
                      </div>

                      <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
                        {notifications.length ? (
                          notifications.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-black">{item.title}</p>
                                  <p className="mt-1 text-xs leading-6 text-[var(--text-muted)]">
                                    {item.description}
                                  </p>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                  {item.href ? (
                                    <Link
                                      href={item.href}
                                      onClick={() => {
                                        void markAsRead(item.id);
                                        setShowNotifications(false);
                                      }}
                                      className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                                    >
                                      فتح
                                    </Link>
                                  ) : null}
                                  {item.status === "جديد" ? (
                                    <button
                                      type="button"
                                      onClick={() => void markAsRead(item.id)}
                                      className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/10"
                                    >
                                      مقروء
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() => void removeNotification(item.id)}
                                    className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/10"
                                  >
                                    حذف
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-center text-sm text-[var(--text-muted)]">
                            لا توجد إشعارات حالية.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </details>

                {user ? (
                  <div className="flex items-center gap-3 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm shadow-[0_18px_50px_rgba(2,8,23,0.14)]">
                    <UserAvatar
                      name={user.name}
                      imageUrl={user.profileImageUrl ?? null}
                      size="sm"
                      className="shrink-0 shadow-none"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold">{user.name}</div>
                      <div className="truncate text-[var(--text-muted)]">
                        {user.role}
                        {user.jobTitle ? ` - ${user.jobTitle}` : ""}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--accent)]"
                  >
                    تسجيل الدخول
                  </Link>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    تسجيل الخروج
                  </button>
                ) : null}
              </div>
            </div>

            <nav className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <NavLink href="/" active={pathname === "/"}>
                {SECTION_LABELS.dashboard}
              </NavLink>
              {sections
                .filter((section) => section !== "dashboard")
                .map((section) => (
                  <NavLink
                    key={section}
                    href={SECTION_PATHS[section]}
                    active={
                      pathname === SECTION_PATHS[section] ||
                      pathname.startsWith(`${SECTION_PATHS[section]}/`)
                    }
                  >
                    {SECTION_LABELS[section]}
                  </NavLink>
                ))}
            </nav>
          </div>
        </div>
      </header>

      {showNotifications ? (
        <button
          type="button"
          aria-label="إغلاق نافذة الإشعارات"
          onClick={() => setShowNotifications(false)}
          className="fixed inset-0 z-40 bg-transparent"
        />
      ) : null}
    </>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`relative z-50 shrink-0 rounded-2xl px-4 py-2 text-sm font-bold transition ${
        active
          ? "bg-[var(--accent)] text-slate-950 shadow-[0_10px_30px_var(--accent-ring)]"
          : "border border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-primary)] hover:border-[var(--accent)]/50"
      }`}
    >
      {children}
    </Link>
  );
}
