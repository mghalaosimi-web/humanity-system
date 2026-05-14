"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import UserAvatar from "@/components/shared/user-avatar";
import { getPageTitle } from "@/config/navigation";
import { useNotifications } from "@/hooks/use-notifications";
import { addAuditEntry } from "@/lib/audit";
import { logoutSession } from "@/lib/api-client";
import { useCurrentUser } from "@/providers/current-user-provider";

const TopNavQuickSettings = dynamic(() => import("@/components/layout/top-nav-quick-settings"), { ssr: false });

type SearchItem = {
  id: string;
  type: "patient" | "case" | "finance" | "pharmacy" | "service" | "route";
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
  patient: "مريض",
  caseLabel: "حالة",
  finance: "مالية",
  medicine: "دواء",
  service: "خدمة",
  route: "وحدة",
  guest: "ضيف",
  notifications: "الإشعارات",
  quickSettings: "الإعدادات السريعة",
  globalSearch: "البحث العام",
  more: "القائمة",
  accountMenu: "الحساب",
  logout: "خروج",
  session: "الجلسة",
  logoutDetails: "تسجيل خروج من النظام.",
  searchError: "تعذر تنفيذ البحث الآن.",
  searchPrompt: "ابحث في المرضى والسجناء والمالية والصيدلية والخدمات والمستخدمين والمرفقات.",
  searching: "جاري البحث...",
  noResults: "لا توجد نتائج مطابقة.",
  searchHeading: "Global Search",
  searchInside: "ابحث داخل النظام كله",
  close: "إغلاق",
  searchPlaceholder: "ابحث عن مريض أو دواء أو خدمة أو تقرير",
  latestAlerts: "آخر التنبيهات",
  done: "تم",
  noNotifications: "لا توجد إشعارات جديدة",
  notRegistered: "غير مسجل",
  myAccount: "حسابي",
  settings: "الإعدادات",
  signOut: "تسجيل الخروج",
} as const;

const localShortcuts: SearchItem[] = [
  { id: "route-patients", type: "route", title: "المرضى", description: "الانتقال إلى صفحة المرضى", actionUrl: "/patients" },
  { id: "route-prisoners", type: "route", title: "السجناء", description: "الانتقال إلى وحدة السجناء", actionUrl: "/prisoners" },
  { id: "route-finance", type: "route", title: "المالية", description: "الانتقال إلى القسم المالي", actionUrl: "/finance" },
  { id: "route-reports", type: "route", title: "التقارير", description: "فتح التقارير", actionUrl: "/reports" },
  { id: "route-services", type: "route", title: "الخدمات", description: "عرض الخدمات الطبية", actionUrl: "/services" },
  { id: "route-users", type: "route", title: "المستخدمون", description: "إدارة المستخدمين والصلاحيات", actionUrl: "/users" },
  { id: "route-attachments", type: "route", title: "المرفقات", description: "الوصول إلى ملفات ومرفقات النظام", actionUrl: "/attachments" },
];

function flattenSearchResults(payload?: SearchPayload["data"], query = "") {
  const rows = [
    ...(payload?.patients ?? []),
    ...(payload?.cases ?? []),
    ...(payload?.finance ?? []),
    ...(payload?.pharmacy ?? []),
    ...(payload?.services ?? []),
  ];

  const shortcutMatches = localShortcuts.filter((item) => {
    const haystack = `${item.title} ${item.description}`.toLowerCase();
    return query && haystack.includes(query.toLowerCase());
  });

  const seen = new Map<string, SearchItem>();
  [...rows, ...shortcutMatches].forEach((row) => {
    seen.set(`${row.type}-${row.id}`, row);
  });
  return Array.from(seen.values()).slice(0, 12);
}

function getTypeLabel(type: SearchItem["type"]) {
  if (type === "patient") return TEXT.patient;
  if (type === "case") return TEXT.caseLabel;
  if (type === "finance") return TEXT.finance;
  if (type === "pharmacy") return TEXT.medicine;
  if (type === "service") return TEXT.service;
  return TEXT.route;
}

function getBadgeClass(type: SearchItem["type"]) {
  if (type === "patient") return "bg-cyan-400/14 text-cyan-300";
  if (type === "case") return "bg-emerald-400/14 text-emerald-300";
  if (type === "finance") return "bg-amber-400/14 text-amber-200";
  if (type === "pharmacy") return "bg-fuchsia-400/14 text-fuchsia-200";
  if (type === "service") return "bg-blue-400/14 text-blue-200";
  return "bg-white/10 text-[var(--text-soft)]";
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
  const pageTitle = pathname.startsWith("/settings/import") ? "استيراد البيانات القديمة" : getPageTitle(pathname);

  const normalizedQuery = searchQuery.trim();

  useEffect(() => {
    if (showSearch) {
      searchInputRef.current?.focus();
    }
  }, [showSearch]);

  useEffect(() => {
    if (!showSearch || normalizedQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");

      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(normalizedQuery)}&limit=5`, {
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

        setSearchResults(flattenSearchResults(payload.data, normalizedQuery));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setSearchResults(flattenSearchResults(undefined, normalizedQuery));
        setSearchError(error instanceof Error ? error.message : TEXT.searchError);
      } finally {
        setSearchLoading(false);
      }
    }, 280);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [normalizedQuery, showSearch]);

  const displaySearchResults = useMemo(() => {
    if (normalizedQuery.length < 2) {
      return flattenSearchResults(undefined, normalizedQuery);
    }

    return flattenSearchResults(
      {
        patients: searchResults.filter((item) => item.type === "patient"),
        cases: searchResults.filter((item) => item.type === "case"),
        finance: searchResults.filter((item) => item.type === "finance"),
        pharmacy: searchResults.filter((item) => item.type === "pharmacy"),
        services: searchResults.filter((item) => item.type === "service"),
      },
      normalizedQuery,
    );
  }, [normalizedQuery, searchResults]);

  useEffect(() => {
    if (!showSearch) {
      return;
    }

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowSearch(false);
      }
    };

    window.addEventListener("keydown", handleKeydown);
    return () => window.removeEventListener("keydown", handleKeydown);
  }, [showSearch]);

  const searchHint = useMemo(() => {
    if (normalizedQuery.length < 2) return TEXT.searchPrompt;
    if (searchLoading) return TEXT.searching;
    if (searchError) return searchError;
    if (!displaySearchResults.length) return TEXT.noResults;
    return `تم العثور على ${displaySearchResults.length} نتيجة`;
  }, [normalizedQuery.length, searchLoading, searchError, displaySearchResults.length]);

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

  if (pathname === "/login") {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-50 px-2.5 pt-2 md:px-4 md:pt-3">
        <div className="mx-auto flex h-[4.35rem] w-full max-w-[36rem] items-center justify-between rounded-[1.55rem] border border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.88),rgba(7,16,28,0.9))] px-2.5 shadow-[0_16px_42px_rgba(0,0,0,0.26)] backdrop-blur-2xl md:max-w-none md:rounded-[1.35rem]">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((current) => !current);
              setShowNotifications(false);
              setShowQuickSettings(false);
              setShowSearch(false);
            }}
            className="flex min-w-0 items-center gap-2 rounded-full px-1"
            aria-label={TEXT.accountMenu}
          >
            <UserAvatar name={user?.name ?? TEXT.guest} imageUrl={user?.profileImageUrl ?? null} size="sm" className="h-11 w-11 rounded-full ring-1 ring-white/10" />
            <div className="min-w-0 text-right">
              <p className="truncate text-[10px] font-black uppercase tracking-[0.22em] text-[#F6D58A]">M.GH.AL ERP</p>
              <h1 className="truncate text-[1rem] font-black text-[var(--text-primary)]">{pageTitle}</h1>
            </div>
          </button>

          <div className="flex items-center gap-1.5" dir="ltr">
            <button
              type="button"
              onClick={() => {
                setShowSearch(true);
                setShowNotifications(false);
                setShowQuickSettings(false);
                setShowProfileMenu(false);
              }}
              className="premium-icon-button"
              data-active={showSearch}
              aria-label={TEXT.globalSearch}
            >
              <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNotifications((current) => !current);
                setShowQuickSettings(false);
                setShowSearch(false);
                setShowProfileMenu(false);
              }}
              className="premium-icon-button relative"
              data-active={showNotifications}
              aria-label={TEXT.notifications}
            >
              <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" />
              </svg>
              {unreadCount ? (
                <span className="absolute right-0 top-0 grid h-4 min-w-4 -translate-y-1/4 translate-x-1/4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white ring-2 ring-[#08111d]">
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
              className="premium-icon-button"
              data-active={showQuickSettings}
              aria-label={TEXT.quickSettings}
            >
              <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" />
                <path d="M4 12h2m12 0h2M12 4v2m0 12v2M6.4 6.4l1.4 1.4m8.4 8.4 1.4 1.4M17.6 6.4l-1.4 1.4m-8.4 8.4-1.4 1.4" strokeLinecap="round" />
              </svg>
            </button>

            <button type="button" onClick={onOpenMobileMenu} className="premium-icon-button md:hidden" aria-label={TEXT.more}>
              <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {showNotifications || showQuickSettings || showSearch || showProfileMenu ? (
        <div className="fixed inset-0 z-[60] bg-[#020817]/62 backdrop-blur-[3px]" onClick={closeOverlays} />
      ) : null}

      {showSearch ? (
        <div className="fixed inset-0 z-[70]" onClick={closeOverlays}>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(79,216,255,0.12),transparent_28%),rgba(2,8,15,0.92)]" />
          <div className="absolute inset-0 overflow-y-auto p-3 pt-4 md:p-6">
            <div className="mx-auto w-full max-w-[44rem]" onClick={(event) => event.stopPropagation()}>
              <div className="rounded-[1.7rem] border border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.95),rgba(7,16,28,0.98))] p-3 shadow-[0_28px_70px_rgba(0,0,0,0.4)] backdrop-blur-3xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-[0.26em] text-[var(--accent)]">{TEXT.searchHeading}</p>
                    <h2 className="mt-1 text-base font-black">{TEXT.searchInside}</h2>
                  </div>
                  <button type="button" onClick={() => setShowSearch(false)} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)]">
                    {TEXT.close}
                  </button>
                </div>

                <div className="sticky top-0 z-10 rounded-[1.2rem] border border-white/10 bg-black/10 p-1">
                  <input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={TEXT.searchPlaceholder}
                    className="field-control h-12 rounded-[1rem] border-transparent bg-transparent pr-4"
                  />
                </div>

                <p className="mt-3 text-right text-[11px] text-[var(--text-muted)]">{searchHint}</p>

                <div className="mt-3 space-y-2">
                  {displaySearchResults.map((item) => (
                    <Link
                      key={`${item.type}-${item.id}`}
                      href={item.actionUrl}
                      onClick={() => setShowSearch(false)}
                      className="flex items-center gap-3 rounded-[1.15rem] border border-white/10 bg-white/[0.03] px-3 py-3"
                    >
                      <span className={`rounded-full px-2 py-1 text-[10px] font-black ${getBadgeClass(item.type)}`}>{getTypeLabel(item.type)}</span>
                      <div className="min-w-0 flex-1 text-right">
                        <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                        <p className="compact-clamp-1 mt-1 text-[11px] text-[var(--text-muted)]">{item.description}</p>
                      </div>
                      <span className="text-[var(--text-muted)]">‹</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {showNotifications ? (
        <div className="fixed inset-x-3 top-[5.4rem] z-[70] rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.96),rgba(7,16,28,0.98))] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)] md:inset-x-auto md:left-4 md:w-[24rem]" onClick={(event) => event.stopPropagation()}>
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[var(--accent)]">{TEXT.notifications}</p>
              <h2 className="text-sm font-black">{TEXT.latestAlerts}</h2>
            </div>
            <button type="button" onClick={() => setShowNotifications(false)} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs font-bold text-[var(--text-muted)]">
              {TEXT.close}
            </button>
          </div>

          <div className="max-h-[20rem] space-y-2 overflow-y-auto">
            {latestItems.length ? (
              latestItems.map((item) => (
                <div key={item.id} className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 text-right">
                      <p className="compact-clamp-1 text-sm font-black">{item.title}</p>
                      <p className="compact-clamp-2 mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{item.description}</p>
                    </div>
                    <button type="button" onClick={() => markAsRead(item.id)} className="rounded-lg border border-white/10 px-2 py-1 text-[10px] font-bold text-[var(--text-muted)]">
                      {TEXT.done}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[1rem] border border-dashed border-white/10 p-4 text-center text-xs text-[var(--text-muted)]">{TEXT.noNotifications}</div>
            )}
          </div>
        </div>
      ) : null}

      {showProfileMenu ? (
        <div className="fixed inset-x-3 top-[5.4rem] z-[70] rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(10,21,37,0.96),rgba(7,16,28,0.98))] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)] md:inset-x-auto md:right-4 md:w-[18rem]" onClick={(event) => event.stopPropagation()}>
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <UserAvatar name={user?.name ?? TEXT.guest} imageUrl={user?.profileImageUrl ?? null} size="md" className="shadow-none" />
            <div className="min-w-0 text-right">
              <p className="truncate text-sm font-black">{user?.name ?? TEXT.guest}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">{user?.role ?? TEXT.notRegistered}</p>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <Link href="/account-status" onClick={closeOverlays} className="flex items-center justify-between rounded-[1rem] bg-white/[0.03] px-3 py-2.5 text-sm font-bold text-[var(--text-soft)]">
              <span>{TEXT.myAccount}</span>
              <span className="text-[var(--text-muted)]">‹</span>
            </Link>
            <Link href="/settings" onClick={closeOverlays} className="flex items-center justify-between rounded-[1rem] bg-white/[0.03] px-3 py-2.5 text-sm font-bold text-[var(--text-soft)]">
              <span>{TEXT.settings}</span>
              <span className="text-[var(--text-muted)]">‹</span>
            </Link>
            <button type="button" onClick={() => void handleLogout()} className="flex w-full items-center justify-between rounded-[1rem] bg-rose-400/10 px-3 py-2.5 text-sm font-bold text-rose-300">
              <span>{TEXT.signOut}</span>
              <span>‹</span>
            </button>
          </div>
        </div>
      ) : null}

      {showQuickSettings ? (
        <div className="fixed inset-x-3 bottom-0 z-[70] md:inset-x-auto md:left-4 md:top-20 md:bottom-auto" onClick={(event) => event.stopPropagation()}>
          <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
        </div>
      ) : null}
    </>
  );
}
