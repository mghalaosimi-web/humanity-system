"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/theme/theme-toggle";
import { useNotifications } from "@/hooks/use-notifications";
import { logoutSession } from "@/lib/api-client";
import { addAuditEntry } from "@/lib/audit";
import { SECTION_LABELS, SECTION_PATHS, getAllowedSections } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const {
    latestItems: notifications,
    unreadCount,
    markAsRead,
    removeNotification,
  } = useNotifications();

  if (pathname === "/login") {
    return null;
  }

  const isOperationalUser =
    !!user &&
    user.accountStatus === "نشط" &&
    user.phoneVerified &&
    user.firstLoginCompleted &&
    !user.mustChangePassword;

  const sections = isOperationalUser ? getAllowedSections(user.role, user.permissions ?? []) : [];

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
      // ignore and continue client refresh
    }

    await refresh();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-color)] bg-[color-mix(in_srgb,var(--app-bg)_86%,transparent)] backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/15 text-lg font-black text-[var(--accent)]">
              هـ
            </span>
            <span>
              <span className="block text-xl font-black">نظام المؤسسة الإنسانية</span>
              <span className="block text-sm text-[var(--text-muted)]">
                إدارة الحالات والسجناء والاعتمادات والصيدلية والتقارير
              </span>
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeToggle />

            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm font-bold">
                <span className="text-base">🔔</span>
                الإشعارات
                {unreadCount ? (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </summary>

              <div className="absolute left-0 mt-3 w-[min(26rem,calc(100vw-1rem))] rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-2xl backdrop-blur-xl">
                <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
                  <div>
                    <p className="text-sm font-black">مركز الإشعارات</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      آخر التنبيهات والعمليات المهمة داخل النظام.
                    </p>
                  </div>
                  <Link
                    href="/activity"
                    className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                  >
                    سجل النشاط
                  </Link>
                </div>

                <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
                  {notifications.length ? (
                    notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-3 transition ${
                          item.tone === "danger"
                            ? "border-rose-500/20 bg-rose-500/10"
                            : item.tone === "warning"
                              ? "border-amber-500/20 bg-amber-500/10"
                              : item.tone === "success"
                                ? "border-emerald-500/20 bg-emerald-500/10"
                                : "border-sky-500/20 bg-sky-500/10"
                        } ${item.status === "جديد" ? "shadow-[0_0_0_1px_rgba(255,255,255,0.06)]" : "opacity-85"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-black">{item.title}</p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                  item.status === "جديد"
                                    ? "bg-[var(--accent)] text-slate-950"
                                    : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                                }`}
                              >
                                {item.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-6 text-[var(--text-muted)]">
                              {item.description}
                            </p>
                            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                              {new Date(item.createdAt).toLocaleString("ar-YE")}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {item.href ? (
                              <Link
                                href={item.href}
                                onClick={() => markAsRead(item.id)}
                                className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                              >
                                فتح
                              </Link>
                            ) : null}
                            {item.status === "جديد" ? (
                              <button
                                type="button"
                                onClick={() => markAsRead(item.id)}
                                className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/10"
                              >
                                مقروء
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => removeNotification(item.id)}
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
            </details>

            {user ? (
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm">
                <div className="font-bold">{user.name}</div>
                <div className="text-[var(--text-muted)]">
                  {user.role}
                  {user.jobTitle ? ` - ${user.jobTitle}` : ""}
                </div>
                <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                  {user.accountStatus} - {user.employeeNumber}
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
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20"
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
          {sections.map((section) => (
            <NavLink
              key={section}
              href={SECTION_PATHS[section]}
              active={pathname === SECTION_PATHS[section] || pathname.startsWith(`${SECTION_PATHS[section]}/`)}
            >
              {SECTION_LABELS[section]}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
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
      className={`shrink-0 rounded-2xl px-4 py-2 text-sm font-bold transition ${
        active
          ? "bg-[var(--accent)] text-slate-950"
          : "border border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-primary)] hover:border-[var(--accent)]/50"
      }`}
    >
      {children}
    </Link>
  );
}
