"use client";

import { ReactNode, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MgBrand from "@/components/branding/mg-brand";
import ThemeToggle from "@/components/theme/theme-toggle";
import { useNotifications } from "@/hooks/use-notifications";
import { logoutSession } from "@/lib/api-client";
import { addAuditEntry } from "@/lib/audit";
import { SECTION_LABELS, SECTION_PATHS, getAllowedSections } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { ACCOUNT_STATUSES } from "@/types/auth";

const TopNavQuickSettings = dynamic(() => import("@/components/layout/top-nav-quick-settings"), {
  loading: () => (
    <div className="w-[22rem] rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-5">
      <div className="skeleton-line h-5 w-28 rounded-full" />
      <div className="mt-4 space-y-3">
        <div className="skeleton-line h-12 rounded-2xl" />
        <div className="skeleton-line h-12 rounded-2xl" />
        <div className="skeleton-line h-12 rounded-2xl" />
      </div>
    </div>
  ),
});

type TopNavProps = {
  placement: "top" | "bottom";
  visible: boolean;
  positionClass: string;
};

export default function TopNav({ placement, visible, positionClass }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const [showQuickSettings, setShowQuickSettings] = useState(false);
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
    user.accountStatus === ACCOUNT_STATUSES[3] &&
    user.phoneVerified &&
    user.firstLoginCompleted &&
    !user.mustChangePassword;

  const sections = isOperationalUser ? getAllowedSections(user.role, user.permissions ?? []) : [];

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
    addAuditEntry({
      action: "ط·آ·ط¢آ·ط·آ¢ط¢آ®ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬",
      module: "ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ·ط·آ¢ط¢آ©",
      actor: user,
      details: "ط·آ·ط¢آ·ط·آ¹ط¢آ¾ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع† ط·آ·ط¢آ·ط·آ¢ط¢آ®ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ¬ ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ  ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ¸ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦.",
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
      <header className={`${positionClass} z-50 transition-transform duration-300 ${visibilityClass}`}>
        <div className={`mx-auto w-[min(100%-1rem,92rem)] ${headerToneClass} border bg-[color-mix(in_srgb,var(--app-bg)_78%,transparent)] px-3 py-3 shadow-[var(--panel-shadow)] backdrop-blur-2xl sm:px-5`}>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-3">
                <MgBrand compact subtitle="ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ¬ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط·إ’ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ¸ط·آ«أ¢â‚¬آ ط·آ·ط¢آ·ط·آ¢ط¢آ³ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ¸ط·آ¸ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ¹ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ·ط·آ¢ط¢آ¥ط·آ·ط¢آ·ط·آ¢ط¢آ¯ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ·ط·آ¢ط¢آ±ط·آ·ط¢آ·ط·آ¢ط¢آ© ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬أ¢â‚¬ع†ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ ط·آ·ط¢آ·ط·آ¢ط¢آ¸ط·آ·ط¢آ·ط·آ¢ط¢آ§ط·آ·ط¢آ¸ط£آ¢أ¢â€ڑآ¬ط¢آ¦" />
                <span className="hidden rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1 text-xs font-black text-[var(--text-muted)] md:inline-flex">
                  ERP Humane Suite
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ThemeToggle />

                {isOperationalUser ? (
                  <Link
                    href="/chat"
                    className={`hover-lift rounded-2xl border px-4 py-2 text-sm font-semibold transition ${
                      pathname === "/chat"
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                        : "border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-primary)]"
                    }`}
                  >
                    ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¯ط·آ·ط¢آ±ط·آ·ط¢آ¯ط·آ·ط¢آ´ط·آ·ط¢آ© ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ·ط¢آ®ط·آ¸أ¢â‚¬â€چط·آ¸ط¸آ¹ط·آ·ط¢آ©
                  </Link>
                ) : null}

                <button
                  type="button"
                  onClick={() => setShowQuickSettings((current) => !current)}
                  className="hover-lift rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]"
                >
                  ط·آ·ط¢آ¥ط·آ·ط¢آ¹ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ·ط¹آ¾ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ´ط·آ·ط¢آ±ط·آ¸ط¸آ¹ط·آ·ط¢آ·
                </button>

                <details className="group relative">
                  <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm font-bold">
                    <span className="text-base">ط¸â€¹ط¹ط›أ¢â‚¬آ¢أ¢â‚¬â€Œ</span>
                    ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¥ط·آ·ط¢آ´ط·آ·ط¢آ¹ط·آ·ط¢آ§ط·آ·ط¢آ±ط·آ·ط¢آ§ط·آ·ط¹آ¾
                    {unreadCount ? (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs text-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </summary>

                  <div className="absolute left-0 mt-3 w-[min(26rem,calc(100vw-1rem))] rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-2xl backdrop-blur-xl">
                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
                      <div>
                        <p className="text-sm font-black">ط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ±ط·آ¸ط¦â€™ط·آ·ط¢آ² ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¥ط·آ·ط¢آ´ط·آ·ط¢آ¹ط·آ·ط¢آ§ط·آ·ط¢آ±ط·آ·ط¢آ§ط·آ·ط¹آ¾</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          ط·آ·ط¢آ¢ط·آ·ط¢آ®ط·آ·ط¢آ± ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¹آ¾ط·آ¸أ¢â‚¬آ ط·آ·ط¢آ¨ط·آ¸ط¸آ¹ط·آ¸أ¢â‚¬طŒط·آ·ط¢آ§ط·آ·ط¹آ¾ ط·آ¸ط«â€ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¹ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬â€چط·آ¸ط¸آ¹ط·آ·ط¢آ§ط·آ·ط¹آ¾ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬طŒط·آ¸أ¢â‚¬آ¦ط·آ·ط¢آ© ط·آ·ط¢آ¯ط·آ·ط¢آ§ط·آ·ط¢آ®ط·آ¸أ¢â‚¬â€چ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸أ¢â‚¬آ ط·آ·ط¢آ¸ط·آ·ط¢آ§ط·آ¸أ¢â‚¬آ¦.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href="/notifications"
                          className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                        >
                          ط·آ·ط¢آ³ط·آ·ط¢آ¬ط·آ¸أ¢â‚¬â€چ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¥ط·آ·ط¢آ´ط·آ·ط¢آ¹ط·آ·ط¢آ§ط·آ·ط¢آ±ط·آ·ط¢آ§ط·آ·ط¹آ¾
                        </Link>
                        <Link
                          href="/activity"
                          className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                        >
                          ط·آ·ط¢آ³ط·آ·ط¢آ¬ط·آ¸أ¢â‚¬â€چ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸أ¢â‚¬آ ط·آ·ط¢آ´ط·آ·ط¢آ§ط·آ·ط¢آ·
                        </Link>
                      </div>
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
                            } ${item.status === "ط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ¸ط¸آ¹ط·آ·ط¢آ¯" ? "shadow-[0_0_0_1px_rgba(255,255,255,0.06)]" : "opacity-85"}`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-black">{item.title}</p>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                      item.status === "ط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ¸ط¸آ¹ط·آ·ط¢آ¯"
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
                                    onClick={() => void markAsRead(item.id)}
                                    className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                                  >
                                    ط·آ¸ط¸آ¾ط·آ·ط¹آ¾ط·آ·ط¢آ­
                                  </Link>
                                ) : null}
                                {item.status === "ط·آ·ط¢آ¬ط·آ·ط¢آ¯ط·آ¸ط¸آ¹ط·آ·ط¢آ¯" ? (
                                  <button
                                    type="button"
                                    onClick={() => void markAsRead(item.id)}
                                    className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/10"
                                  >
                                    ط·آ¸أ¢â‚¬آ¦ط·آ¸أ¢â‚¬ع‘ط·آ·ط¢آ±ط·آ¸ط«â€ ط·آ·ط·إ’
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => void removeNotification(item.id)}
                                  className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/10"
                                >
                                  ط·آ·ط¢آ­ط·آ·ط¢آ°ط·آ¸ط¸آ¾
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-center text-sm text-[var(--text-muted)]">
                          ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ§ ط·آ·ط¹آ¾ط·آ¸ط«â€ ط·آ·ط¢آ¬ط·آ·ط¢آ¯ ط·آ·ط¢آ¥ط·آ·ط¢آ´ط·آ·ط¢آ¹ط·آ·ط¢آ§ط·آ·ط¢آ±ط·آ·ط¢آ§ط·آ·ط¹آ¾ ط·آ·ط¢آ­ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ¸ط¸آ¹ط·آ·ط¢آ©.
                        </div>
                      )}
                    </div>
                  </div>
                </details>

                {user ? (
                  <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm shadow-[0_18px_50px_rgba(2,8,23,0.14)]">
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
                    ط·آ·ط¹آ¾ط·آ·ط¢آ³ط·آ·ط¢آ¬ط·آ¸ط¸آ¹ط·آ¸أ¢â‚¬â€چ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ¯ط·آ·ط¢آ®ط·آ¸ط«â€ ط·آ¸أ¢â‚¬â€چ
                  </Link>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    ط·آ·ط¹آ¾ط·آ·ط¢آ³ط·آ·ط¢آ¬ط·آ¸ط¸آ¹ط·آ¸أ¢â‚¬â€چ ط·آ·ط¢آ§ط·آ¸أ¢â‚¬â€چط·آ·ط¢آ®ط·آ·ط¢آ±ط·آ¸ط«â€ ط·آ·ط¢آ¬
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

      {showQuickSettings ? (
        <div className="fixed inset-0 z-[60] bg-slate-950/45 backdrop-blur-sm" onClick={() => setShowQuickSettings(false)}>
          <div
            className={`absolute ${placement === "bottom" ? "bottom-24 left-4" : "left-4 top-24"}`}
            onClick={(event) => event.stopPropagation()}
          >
            <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
          </div>
        </div>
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
      className={`shrink-0 rounded-2xl px-4 py-2 text-sm font-bold transition ${
        active
          ? "bg-[var(--accent)] text-slate-950 shadow-[0_10px_30px_var(--accent-ring)]"
          : "border border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-primary)] hover:border-[var(--accent)]/50"
      }`}
    >
      {children}
    </Link>
  );
}
