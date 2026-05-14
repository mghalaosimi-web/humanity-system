"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import UserAvatar from "@/components/shared/user-avatar";
import { getPageTitle } from "@/config/navigation";
import { useNotifications } from "@/hooks/use-notifications";
import { logoutSession } from "@/lib/api-client";
import { addAuditEntry } from "@/lib/audit";
import { useCurrentUser } from "@/providers/current-user-provider";

const TopNavQuickSettings = dynamic(() => import("@/components/layout/top-nav-quick-settings"), { ssr: false });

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
  };
};

const TEXT = {
  patient: "\u0645\u0631\u064a\u0636",
  caseLabel: "\u062d\u0627\u0644\u0629",
  finance: "\u0645\u0627\u0644\u064a\u0629",
  medicine: "\u062f\u0648\u0627\u0621",
  service: "\u062e\u062f\u0645\u0629",
  guest: "\u0636\u064a\u0641",
  notifications: "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a",
  quickSettings: "\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a\u0020\u0627\u0644\u0633\u0631\u064a\u0639\u0629",
  globalSearch: "\u0627\u0644\u0628\u062d\u062b\u0020\u0627\u0644\u0639\u0627\u0645",
  more: "\u0627\u0644\u0645\u0632\u064a\u062f",
  accountMenu: "\u0642\u0627\u0626\u0645\u0629\u0020\u0627\u0644\u062d\u0633\u0627\u0628",
  logout: "\u062e\u0631\u0648\u062c",
  session: "\u0627\u0644\u062c\u0644\u0633\u0629",
  logoutDetails: "\u062a\u0633\u062c\u064a\u0644\u0020\u062e\u0631\u0648\u062c\u0020\u0645\u0646\u0020\u0627\u0644\u0646\u0638\u0627\u0645\u002e",
  searchError: "\u062a\u0639\u0630\u0631\u0020\u062a\u0646\u0641\u064a\u0630\u0020\u0627\u0644\u0628\u062d\u062b\u0020\u0627\u0644\u0622\u0646\u002e",
  searchPrompt: "\u0627\u0628\u062d\u062b\u0020\u0639\u0646\u0020\u0627\u0644\u0645\u0631\u0636\u0649\u0020\u0623\u0648\u0020\u0627\u0644\u0633\u062c\u0646\u0627\u0621\u0020\u0623\u0648\u0020\u0627\u0644\u062d\u0627\u0644\u0627\u062a\u0020\u0623\u0648\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629\u0020\u0623\u0648\u0020\u0627\u0644\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u0627\u0644\u064a\u0629\u002e",
  searching: "\u062c\u0627\u0631\u064a\u0020\u0627\u0644\u0628\u062d\u062b\u002e\u002e\u002e",
  foundStart: "\u062a\u0645\u0020\u0627\u0644\u0639\u062b\u0648\u0631\u0020\u0639\u0644\u0649\u0020",
  foundEnd: "\u0020\u0646\u062a\u064a\u062c\u0629\u002e",
  noResults: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0646\u062a\u0627\u0626\u062c\u0020\u0645\u0637\u0627\u0628\u0642\u0629\u002e",
  searchHeading: "\u0628\u062d\u062b\u0020\u0639\u0627\u0645",
  searchInside: "\u0627\u0628\u062d\u062b\u0020\u062f\u0627\u062e\u0644\u0020\u0627\u0644\u0646\u0638\u0627\u0645",
  close: "\u0625\u063a\u0644\u0627\u0642",
  searchPlaceholder: "\u0627\u0628\u062d\u062b\u0020\u0639\u0646\u0020\u0645\u0631\u064a\u0636\u0020\u0623\u0648\u0020\u0633\u062c\u064a\u0646\u0020\u0623\u0648\u0020\u062f\u0648\u0627\u0621\u0020\u0623\u0648\u0020\u062d\u0631\u0643\u0629\u0020\u0645\u0627\u0644\u064a\u0629",
  latestAlerts: "\u0622\u062e\u0631\u0020\u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a",
  done: "\u062a\u0645",
  noNotifications: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0625\u0634\u0639\u0627\u0631\u0627\u062a\u0020\u062c\u062f\u064a\u062f\u0629",
  notRegistered: "\u063a\u064a\u0631\u0020\u0645\u0633\u062c\u0644",
  myAccount: "\u062d\u0633\u0627\u0628\u064a",
  settings: "\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a",
  signOut: "\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u062e\u0631\u0648\u062c",
} as const;

function flattenSearchResults(payload?: SearchPayload["data"]) {
  const rows = [
    ...(payload?.patients ?? []),
    ...(payload?.cases ?? []),
    ...(payload?.finance ?? []),
    ...(payload?.pharmacy ?? []),
    ...(payload?.services ?? []),
  ];

  const seen = new Map<string, SearchItem>();
  rows.forEach((row) => seen.set(`${row.type}-${row.id}`, row));
  return Array.from(seen.values()).slice(0, 10);
}

function getTypeLabel(type: SearchItem["type"]) {
  if (type === "patient") return TEXT.patient;
  if (type === "case") return TEXT.caseLabel;
  if (type === "finance") return TEXT.finance;
  if (type === "pharmacy") return TEXT.medicine;
  return TEXT.service;
}

function iconButtonClass(active: boolean) {
  return `relative grid h-11 w-11 place-items-center rounded-full border transition ${
    active
      ? "border-sky-400/45 bg-sky-400/12 text-sky-300 shadow-[0_10px_30px_rgba(56,189,248,0.15)]"
      : "border-[rgba(64,110,170,0.18)] bg-[color-mix(in_srgb,var(--surface-2)_94%,#071120)] text-[var(--text-soft)]"
  }`;
}

export default function TopHeader({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refresh } = useCurrentUser();
  const { latestItems, unreadCount, markAsRead } = useNotifications();
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const normalizedQuery = searchQuery.trim();

  useEffect(() => {
    if (!showSearch) {
      return;
    }

    searchInputRef.current?.focus();

    if (normalizedQuery.length < 2) {
      setSearchResults([]);
      setSearchError("");
      setSearchLoading(false);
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
          headers: { Accept: "application/json; charset=utf-8" },
        });

        const payload = (await response.json()) as SearchPayload & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || TEXT.searchError);
        }

        setSearchResults(flattenSearchResults(payload.data));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setSearchResults([]);
        setSearchError(error instanceof Error ? error.message : TEXT.searchError);
      } finally {
        setSearchLoading(false);
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [normalizedQuery, showSearch]);

  const closeOverlays = () => {
    setShowQuickSettings(false);
    setShowNotifications(false);
    setShowSearch(false);
    setShowProfileMenu(false);
  };

  const handleLogout = async () => {
    addAuditEntry({
      action: TEXT.logout,
      module: TEXT.session,
      actor: user,
      details: TEXT.logoutDetails,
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

  const searchHint =
    normalizedQuery.length < 2
      ? TEXT.searchPrompt
      : searchLoading
        ? TEXT.searching
        : searchError
          ? searchError
          : searchResults.length
            ? `${TEXT.foundStart}${searchResults.length}${TEXT.foundEnd}`
            : TEXT.noResults;

  if (pathname === "/login") {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[rgba(64,110,170,0.18)] bg-[color-mix(in_srgb,var(--surface-1)_95%,#020817)] backdrop-blur-2xl">
        <div className="mx-auto flex min-h-[4.85rem] w-[min(100%-1rem,34rem)] items-center justify-between px-1 py-2 md:w-auto md:px-4">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((current) => !current);
              setShowNotifications(false);
              setShowQuickSettings(false);
              setShowSearch(false);
            }}
            className="flex min-w-0 items-center gap-2 rounded-[1.2rem] px-1 py-1"
            aria-label={TEXT.accountMenu}
          >
            <UserAvatar
              name={user?.name ?? TEXT.guest}
              imageUrl={user?.profileImageUrl ?? null}
              size="sm"
              className="h-12 w-12 shrink-0 rounded-full ring-1 ring-[rgba(88,136,210,0.3)]"
            />

            <div className="min-w-0 text-right">
              <p className="truncate text-[10px] font-black uppercase tracking-[0.3em] text-[var(--text-muted)]">M.GH.AL ERP</p>
              <h1 className="truncate text-[1.12rem] font-black text-[var(--text-primary)]">{getPageTitle(pathname)}</h1>
            </div>
          </button>

          <div className="flex items-center gap-2" dir="ltr">
            <button
              type="button"
              onClick={() => {
                setShowNotifications((current) => !current);
                setShowQuickSettings(false);
                setShowSearch(false);
                setShowProfileMenu(false);
              }}
              className={iconButtonClass(showNotifications)}
              aria-label={TEXT.notifications}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" />
              </svg>
              {unreadCount ? (
                <span className="absolute right-0 top-0 grid h-5 min-w-5 -translate-y-1/4 translate-x-1/4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-[#08111d]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowQuickSettings((current) => !current);
                setShowNotifications(false);
                setShowSearch(false);
                setShowProfileMenu(false);
              }}
              className={iconButtonClass(showQuickSettings)}
              aria-label={TEXT.quickSettings}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSearch((current) => !current);
                setShowNotifications(false);
                setShowQuickSettings(false);
                setShowProfileMenu(false);
              }}
              className={iconButtonClass(showSearch)}
              aria-label={TEXT.globalSearch}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                closeOverlays();
                onOpenMobileMenu();
              }}
              className={`${iconButtonClass(false)} md:hidden`}
              aria-label={TEXT.more}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {showNotifications || showQuickSettings || showSearch || showProfileMenu ? (
        <div className="fixed inset-0 z-[60] bg-[#020817]/60 backdrop-blur-[2px]" onClick={closeOverlays} />
      ) : null}

      {showSearch ? (
        <div
          className="fixed inset-x-0 bottom-0 z-[70] rounded-t-[1.7rem] border border-[rgba(64,110,170,0.18)] bg-[color-mix(in_srgb,var(--surface-1)_97%,#030914)] p-4 shadow-[0_-18px_50px_rgba(0,0,0,0.45)] md:inset-x-auto md:left-1/2 md:top-20 md:bottom-auto md:w-[30rem] md:-translate-x-1/2 md:rounded-[1.7rem]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--accent)]">{TEXT.searchHeading}</p>
              <h2 className="text-sm font-black">{TEXT.searchInside}</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowSearch(false)}
              className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)]"
            >
              {TEXT.close}
            </button>
          </div>

          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={TEXT.searchPlaceholder}
            className="field-control h-11 rounded-2xl"
          />

          <p className="mt-3 text-right text-[11px] text-[var(--text-muted)]">{searchHint}</p>

          <div className="mt-3 max-h-[52vh] space-y-2 overflow-y-auto">
            {searchResults.map((item) => (
              <Link
                key={`${item.type}-${item.id}`}
                href={item.actionUrl}
                onClick={() => setShowSearch(false)}
                className="flex items-start gap-3 rounded-[1.15rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-3"
              >
                <span className="rounded-full bg-[var(--accent)]/12 px-2 py-1 text-[10px] font-black text-[var(--accent)]">
                  {getTypeLabel(item.type)}
                </span>
                <div className="min-w-0 flex-1 text-right">
                  <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                  <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{item.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {showNotifications ? (
        <div
          className="fixed inset-x-3 top-[5.35rem] z-[70] rounded-[1.5rem] border border-[rgba(64,110,170,0.18)] bg-[color-mix(in_srgb,var(--surface-1)_97%,#030914)] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)] md:inset-x-auto md:left-4 md:w-[24rem]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-color)] pb-2">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--accent)]">{TEXT.notifications}</p>
              <h2 className="text-sm font-black">{TEXT.latestAlerts}</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--text-muted)]"
            >
              {TEXT.close}
            </button>
          </div>

          <div className="max-h-[20rem] space-y-2 overflow-y-auto">
            {latestItems.length ? (
              latestItems.map((item) => (
                <div key={item.id} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 text-right">
                      <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                      <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="rounded-lg border border-[var(--border-color)] px-2 py-1 text-[10px] font-bold text-[var(--text-muted)]"
                    >
                      {TEXT.done}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[1rem] border border-dashed border-[var(--border-color)] p-4 text-center text-xs text-[var(--text-muted)]">
                {TEXT.noNotifications}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {showProfileMenu ? (
        <div
          className="fixed inset-x-3 top-[5.35rem] z-[70] rounded-[1.5rem] border border-[rgba(64,110,170,0.18)] bg-[color-mix(in_srgb,var(--surface-1)_97%,#030914)] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)] md:inset-x-auto md:right-4 md:w-[18rem]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center gap-3 border-b border-[var(--border-color)] pb-3">
            <UserAvatar name={user?.name ?? TEXT.guest} imageUrl={user?.profileImageUrl ?? null} size="md" className="shadow-none" />
            <div className="min-w-0 text-right">
              <p className="truncate text-sm font-black">{user?.name ?? TEXT.guest}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">{user?.role ?? TEXT.notRegistered}</p>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <Link href="/account-status" onClick={closeOverlays} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)]">
              <span>{TEXT.myAccount}</span>
              <span className="text-[var(--text-muted)]">‹</span>
            </Link>
            <Link href="/settings" onClick={closeOverlays} className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-[var(--text-soft)]">
              <span>{TEXT.settings}</span>
              <span className="text-[var(--text-muted)]">‹</span>
            </Link>
            <button type="button" onClick={() => void handleLogout()} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-bold text-rose-300">
              <span>{TEXT.signOut}</span>
              <span>‹</span>
            </button>
          </div>
        </div>
      ) : null}

      {showQuickSettings ? (
        <div
          className="fixed inset-x-3 bottom-4 z-[70] md:inset-x-auto md:left-4 md:top-20 md:bottom-auto"
          onClick={(event) => event.stopPropagation()}
        >
          <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
        </div>
      ) : null}
    </>
  );
}
