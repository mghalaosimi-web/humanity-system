"use client";
import { useEffect, useState } from "react";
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

type SearchItem = {
  id: string;
  type: "patient" | "case" | "finance" | "pharmacy" | "service";
  title: string;
  description: string;
  actionUrl: string;
};

type SearchPayload = {
  data?: {
    patients?: SearchItem[];
    cases?: SearchItem[];
    finance?: SearchItem[];
    pharmacy?: SearchItem[];
    services?: SearchItem[];
    all?: SearchItem[];
  };
};

function actionButtonClass(active = false) {
  return `grid h-9 w-9 place-items-center rounded-2xl border text-[var(--text-soft)] transition ${
    active
      ? "border-[var(--accent)]/55 bg-[var(--accent)]/15 text-[var(--accent)]"
      : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
  }`;
}

function getTypeLabel(type: SearchItem["type"]) {
  if (type === "patient") return "ط¸â€¦ط·آ±ط¸ظ¹ط·آ¶";
  if (type === "case") return "ط·آ­ط·آ§ط¸â€‍ط·آ©";
  if (type === "finance") return "ط¸â€¦ط·آ§ط¸â€‍ط¸ظ¹ط·آ©";
  if (type === "pharmacy") return "ط·آ¯ط¸ث†ط·آ§ط·طŒ";
  return "ط·آ®ط·آ¯ط¸â€¦ط·آ©";
}

function flattenSearchResults(payload?: SearchPayload["data"]) {
  const grouped = [
    ...(payload?.patients ?? []),
    ...(payload?.cases ?? []),
    ...(payload?.finance ?? []),
    ...(payload?.pharmacy ?? []),
    ...(payload?.services ?? []),
  ];

  const unique = new Map<string, SearchItem>();
  for (const item of grouped) {
    unique.set(item.id, item);
  }

  return Array.from(unique.values()).slice(0, 12);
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
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const normalizedQuery = searchQuery.trim();

  useEffect(() => {
    if (!showSearch) {
      return;
    }

    if (normalizedQuery.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError("");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(normalizedQuery)}&limit=4`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json; charset=utf-8",
          },
        });
        const payload = (await response.json()) as SearchPayload & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || "ط·ع¾ط·آ¹ط·آ°ط·آ± ط·ع¾ط¸â€ ط¸ظ¾ط¸ظ¹ط·آ° ط·آ§ط¸â€‍ط·آ¨ط·آ­ط·آ« ط·آ§ط¸â€‍ط·آ¢ط¸â€ .");
        }
        setSearchResults(flattenSearchResults(payload.data));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setSearchResults([]);
        setSearchError(error instanceof Error ? error.message : "ط·ع¾ط·آ¹ط·آ°ط·آ± ط·ع¾ط¸â€ ط¸ظ¾ط¸ظ¹ط·آ° ط·آ§ط¸â€‍ط·آ¨ط·آ­ط·آ« ط·آ§ط¸â€‍ط·آ¢ط¸â€ .");
      } finally {
        setSearchLoading(false);
      }
    }, 360);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [normalizedQuery, showSearch]);

  if (pathname === "/login") {
    return null;
  }

  const closeOverlays = () => {
    setShowNotifications(false);
    setShowProfileMenu(false);
    setShowQuickSettings(false);
    setShowSearch(false);
  };

  const handleLogout = async () => {
    addAuditEntry({
      action: "ط·آ®ط·آ±ط¸ث†ط·آ¬",
      module: "ط·آ§ط¸â€‍ط·آ¬ط¸â€‍ط·آ³ط·آ©",
      actor: user,
      details: "ط·ع¾ط·آ³ط·آ¬ط¸ظ¹ط¸â€‍ ط·آ®ط·آ±ط¸ث†ط·آ¬ ط¸â€¦ط¸â€  ط·آ§ط¸â€‍ط¸â€ ط·آ¸ط·آ§ط¸â€¦.",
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

  const searchHint = (() => {
    if (normalizedQuery.length < 2) {
      return "ط·آ§ط·آ¨ط·آ­ط·آ« ط·آ¹ط¸â€  ط·آ§ط¸â€‍ط¸â€¦ط·آ±ط·آ¶ط¸â€° ط·آ£ط¸ث† ط·آ§ط¸â€‍ط·آ³ط·آ¬ط¸â€ ط·آ§ط·طŒ ط·آ£ط¸ث† ط·آ§ط¸â€‍ط·آ£ط·آ¯ط¸ث†ط¸ظ¹ط·آ© ط·آ£ط¸ث† ط·آ§ط¸â€‍ط·آ­ط·آ±ط¸ئ’ط·آ§ط·ع¾ ط·آ§ط¸â€‍ط¸â€¦ط·آ§ط¸â€‍ط¸ظ¹ط·آ© ط·آ£ط¸ث† ط·آ§ط¸â€‍ط·آ­ط·آ§ط¸â€‍ط·آ§ط·ع¾.";
    }
    if (searchLoading) {
      return "ط·آ¬ط·آ§ط·آ±ط¸ع† ط·آ§ط¸â€‍ط·آ¨ط·آ­ط·آ« ط¸ظ¾ط¸ظ¹ ط·آ§ط¸â€‍ط·آ¨ط¸ظ¹ط·آ§ط¸â€ ط·آ§ط·ع¾ ط·آ§ط¸â€‍ط¸â€¦ط·ع¾ط·آ§ط·آ­ط·آ©...";
    }
    if (searchError) {
      return searchError;
    }
    if (!searchResults.length) {
      return "ط¸â€‍ط·آ§ ط·ع¾ط¸ث†ط·آ¬ط·آ¯ ط¸â€ ط·ع¾ط·آ§ط·آ¦ط·آ¬ ط¸â€¦ط·آ·ط·آ§ط·آ¨ط¸â€ڑط·آ©.";
    }
    return `ط·ع¾ط¸â€¦ ط·آ§ط¸â€‍ط·آ¹ط·آ«ط¸ث†ط·آ± ط·آ¹ط¸â€‍ط¸â€° ${searchResults.length} ط¸â€ ط·ع¾ط¸ظ¹ط·آ¬ط·آ©.`;
  })();

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_94%,#020617)] backdrop-blur-2xl">
        <div className="flex min-h-[4.15rem] items-center gap-2 px-3 sm:px-4 xl:px-8">
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                closeOverlays();
                onOpenMobileMenu();
              }}
              className={`${actionButtonClass()} md:hidden`}
              aria-label="ط¸ظ¾ط·ع¾ط·آ­ ط·آ§ط¸â€‍ط¸â€ڑط·آ§ط·آ¦ط¸â€¦ط·آ©"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
            <div className="hidden md:block">
              <MgBrand compact subtitle="ط¸ث†ط·آ§ط·آ¬ط¸â€،ط·آ© ط·ع¾ط·آ´ط·ط›ط¸ظ¹ط¸â€‍ط¸ظ¹ط·آ© ط·آ­ط·آ¯ط¸ظ¹ط·آ«ط·آ©" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <UserAvatar
                name={user?.name ?? "ط·آ¶ط¸ظ¹ط¸ظ¾"}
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
            <button
              type="button"
              onClick={() => {
                setShowSearch((current) => !current);
                setShowNotifications(false);
                setShowProfileMenu(false);
                setShowQuickSettings(false);
              }}
              className={actionButtonClass(showSearch)}
              aria-label="ط·آ§ط¸â€‍ط·آ¨ط·آ­ط·آ« ط·آ§ط¸â€‍ط·آ¹ط·آ§ط¸â€¦"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNotifications((current) => !current);
                setShowProfileMenu(false);
                setShowQuickSettings(false);
                setShowSearch(false);
              }}
              className={actionButtonClass(showNotifications)}
              aria-label="ط·آ§ط¸â€‍ط·آ¥ط·آ´ط·آ¹ط·آ§ط·آ±ط·آ§ط·ع¾"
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
                setShowSearch(false);
              }}
              className={actionButtonClass(showQuickSettings)}
              aria-label="ط·آ§ط¸â€‍ط·آ¥ط·آ¹ط·آ¯ط·آ§ط·آ¯ط·آ§ط·ع¾ ط·آ§ط¸â€‍ط·آ³ط·آ±ط¸ظ¹ط·آ¹ط·آ©"
            >
              <NavIcon name="settings" className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((current) => !current);
                setShowNotifications(false);
                setShowQuickSettings(false);
                setShowSearch(false);
              }}
              className="flex items-center gap-2 rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-2 py-1.5"
              aria-label="ط¸â€ڑط·آ§ط·آ¦ط¸â€¦ط·آ© ط·آ§ط¸â€‍ط·آ­ط·آ³ط·آ§ط·آ¨"
            >
              <UserAvatar
                name={user?.name ?? "ط·آ¶ط¸ظ¹ط¸ظ¾"}
                imageUrl={user?.profileImageUrl ?? null}
                size="sm"
                className="shadow-none"
              />
              <div className="hidden max-w-[7rem] text-right md:block">
                <p className="truncate text-xs font-black">{user?.name ?? "ط·آ¶ط¸ظ¹ط¸ظ¾"}</p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">{user?.role ?? "ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط·آ³ط·آ¬ط¸â€‍"}</p>
              </div>
            </button>

            {showNotifications ? (
              <div className="mobile-sheet absolute left-0 top-[calc(100%+0.6rem)] z-[70] w-[min(22rem,calc(100vw-1rem))] p-3">
                <div className="mb-2 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">ط·آ§ط¸â€‍ط·آ¥ط·آ´ط·آ¹ط·آ§ط·آ±ط·آ§ط·ع¾</p>
                    <p className="text-[11px] text-[var(--text-muted)]">ط·آ¢ط·آ®ط·آ± ط·آ§ط¸â€‍ط·ع¾ط¸â€ ط·آ¨ط¸ظ¹ط¸â€،ط·آ§ط·ع¾ ط·آ§ط¸â€‍ط¸â€¦ط¸â€،ط¸â€¦ط·آ© ط·آ¯ط·آ§ط·آ®ط¸â€‍ ط·آ§ط¸â€‍ط¸â€ ط·آ¸ط·آ§ط¸â€¦</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-bold text-[var(--text-muted)]"
                  >
                    ط·آ¥ط·ط›ط¸â€‍ط·آ§ط¸â€ڑ
                  </button>
                </div>
                <div className="max-h-[min(56vh,22rem)] space-y-2 overflow-y-auto">
                  {latestItems.length ? (
                    latestItems.map((item) => (
                      <div key={item.id} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                            <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">
                              {item.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => markAsRead(item.id)}
                            className="rounded-lg border border-[var(--border-color)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)]"
                          >
                            ط·ع¾ط¸â€¦
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[1rem] border border-dashed border-[var(--border-color)] p-4 text-center text-xs text-[var(--text-muted)]">
                      ط¸â€‍ط·آ§ ط·ع¾ط¸ث†ط·آ¬ط·آ¯ ط·آ¥ط·آ´ط·آ¹ط·آ§ط·آ±ط·آ§ط·ع¾ ط·آ¬ط·آ¯ط¸ظ¹ط·آ¯ط·آ©
                    </div>
                  )}
                </div>
                <Link
                  href="/activity"
                  onClick={() => setShowNotifications(false)}
                  className="mt-2 inline-flex text-xs font-bold text-[var(--accent)]"
                >
                  ط¸ظ¾ط·ع¾ط·آ­ ط·آ§ط¸â€‍ط·آ³ط·آ¬ط¸â€‍
                </Link>
              </div>
            ) : null}

            {showProfileMenu ? (
              <div className="mobile-sheet absolute left-0 top-[calc(100%+0.6rem)] z-[70] w-[min(18rem,calc(100vw-1rem))] p-3">
                <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-3">
                  <UserAvatar
                    name={user?.name ?? "ط·آ¶ط¸ظ¹ط¸ظ¾"}
                    imageUrl={user?.profileImageUrl ?? null}
                    size="md"
                    className="shrink-0 shadow-none"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">{user?.name ?? "ط·آ¶ط¸ظ¹ط¸ظ¾"}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">{user?.role ?? "ط·ط›ط¸ظ¹ط·آ± ط¸â€¦ط·آ³ط·آ¬ط¸â€‍"}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <Link
                    href="/account-status"
                    onClick={closeOverlays}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]"
                  >
                    <NavIcon name="users" className="h-4 w-4" />
                    ط·آ­ط·آ³ط·آ§ط·آ¨ط¸ظ¹
                  </Link>
                  <Link
                    href="/settings"
                    onClick={closeOverlays}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)] transition hover:bg-[var(--surface-2)]"
                  >
                    <NavIcon name="settings" className="h-4 w-4" />
                    ط·آ§ط¸â€‍ط·آ¥ط·آ¹ط·آ¯ط·آ§ط·آ¯ط·آ§ط·ع¾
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
                    ط·ع¾ط·آ³ط·آ¬ط¸ظ¹ط¸â€‍ ط·آ§ط¸â€‍ط·آ®ط·آ±ط¸ث†ط·آ¬
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {showSearch ? (
        <div className="fixed inset-x-0 top-0 z-[75] md:inset-x-auto md:left-1/2 md:top-24 md:w-[min(42rem,calc(100vw-2rem))] md:-translate-x-1/2">
          <div
            className="mx-3 mt-[4.85rem] rounded-[1.6rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_94%,#020617)] p-3 shadow-[0_28px_80px_rgba(2,8,23,0.45)] backdrop-blur-2xl md:mx-0 md:mt-0 md:p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--accent)]">
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="11" cy="11" r="6" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              </div>
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="ط·آ§ط·آ¨ط·آ­ط·آ« ط·آ¹ط¸â€  ط¸â€¦ط·آ±ط¸ظ¹ط·آ¶ ط·آ£ط¸ث† ط·آ³ط·آ¬ط¸ظ¹ط¸â€  ط·آ£ط¸ث† ط·آ¯ط¸ث†ط·آ§ط·طŒ ط·آ£ط¸ث† ط·آ­ط·آ±ط¸ئ’ط·آ© ط¸â€¦ط·آ§ط¸â€‍ط¸ظ¹ط·آ©"
                className="field-control h-10 flex-1 rounded-2xl px-4 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowSearch(false)}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2 text-xs font-bold text-[var(--text-muted)]"
              >
                ط·آ¥ط·ط›ط¸â€‍ط·آ§ط¸â€ڑ
              </button>
            </div>

            <p className="mt-3 text-xs text-[var(--text-muted)]">{searchHint}</p>

            <div className="mt-3 max-h-[min(58vh,28rem)] space-y-2 overflow-y-auto">
              {searchResults.map((item) => (
                <Link
                  key={item.id}
                  href={item.actionUrl}
                  onClick={() => setShowSearch(false)}
                  className="flex items-start gap-3 rounded-[1.15rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-3 transition hover:border-[var(--accent)]/35 hover:bg-[var(--surface-3)]"
                >
                  <span className="rounded-full bg-[var(--accent)]/12 px-2 py-1 text-[10px] font-black text-[var(--accent)]">
                    {getTypeLabel(item.type)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                    <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{item.description}</p>
                  </div>
                  <span className="text-xs font-bold text-[var(--accent)]">ط¸ظ¾ط·ع¾ط·آ­</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {(showQuickSettings || showNotifications || showProfileMenu || showSearch) ? (
        <div className="fixed inset-0 z-[60] bg-slate-950/45 backdrop-blur-[2px]" onClick={closeOverlays} />
      ) : null}

      {showQuickSettings ? (
        <div
          className="fixed inset-x-3 bottom-4 z-[80] md:inset-x-auto md:left-4 md:top-24 md:bottom-auto"
          onClick={(event) => event.stopPropagation()}
        >
          <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
        </div>
      ) : null}
    </>
  );
}
