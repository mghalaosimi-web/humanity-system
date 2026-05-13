"use client";

import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import NavIcon from "@/components/layout/nav-icon";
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
    all?: SearchItem[];
  };
};

function getTypeLabel(type: SearchItem["type"]) {
  if (type === "patient") return "مريض";
  if (type === "case") return "حالة";
  if (type === "finance") return "مالية";
  if (type === "pharmacy") return "دواء";
  return "خدمة";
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

  const searchInputRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = searchQuery.trim();

  useEffect(() => {
    if (!showSearch) {
      return;
    }
    searchInputRef.current?.focus();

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
          throw new Error(payload.error || "تعذر تنفيذ البحث الآن.");
        }
        setSearchResults(flattenSearchResults(payload.data));
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setSearchResults([]);
        setSearchError(error instanceof Error ? error.message : "تعذر تنفيذ البحث الآن.");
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

  const actionBtnClass = (active: boolean) => 
    `grid h-9 w-9 shrink-0 place-items-center rounded-2xl transition-all duration-200 ${
      active 
        ? "bg-[var(--accent)] text-[var(--app-bg)] shadow-[0_4px_12px_var(--accent-ring)]" 
        : "bg-[var(--surface-2)] text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)] border border-[var(--border-color)]"
    }`;

  const searchHint = (() => {
    if (normalizedQuery.length < 2) return "ابحث عن مريض، سجين، حالة، أو دواء...";
    if (searchLoading) return "جاري البحث...";
    if (searchError) return searchError;
    if (!searchResults.length) return "لا توجد نتائج مطابقة.";
    return `تم العثور على ${searchResults.length} نتيجة.`;
  })();

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_92%,#020617)] backdrop-blur-2xl">
        <div className="flex min-h-[3.8rem] items-center justify-between gap-2 px-3 md:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((prev) => !prev);
                setShowNotifications(false);
                setShowSearch(false);
                setShowQuickSettings(false);
              }}
              className="shrink-0 transition-transform active:scale-95"
            >
              <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl} size="sm" rounded="xl" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[8px] font-black uppercase tracking-[0.2em] text-[var(--text-muted)]">M.GH.AL ERP</p>
              <h1 className="truncate text-xs font-black text-[var(--text-primary)]">{getPageTitle(pathname)}</h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                setShowNotifications(false);
                setShowProfileMenu(false);
                setShowQuickSettings(false);
              }}
              className={actionBtnClass(showSearch)}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="6" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNotifications((prev) => !prev);
                setShowSearch(false);
                setShowProfileMenu(false);
                setShowQuickSettings(false);
              }}
              className={actionBtnClass(showNotifications)}
            >
              <div className="relative">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-rose-500 text-[7px] font-black text-white shadow-sm ring-2 ring-[var(--surface-1)]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowQuickSettings((prev) => !prev);
                setShowNotifications(false);
                setShowSearch(false);
                setShowProfileMenu(false);
              }}
              className={actionBtnClass(showQuickSettings)}
            >
               <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
          </div>
        </div>
      </header>

      {/* OVERLAY BG */}
      {(showSearch || showNotifications || showProfileMenu || showQuickSettings) && (
        <div className="fixed inset-0 z-[60] bg-[#020617]/60 backdrop-blur-sm transition-opacity" onClick={closeOverlays} />
      )}

      {/* SEARCH PANEL */}
      {showSearch && (
        <div className="fixed inset-x-0 bottom-0 z-[70] flex max-h-[85vh] flex-col rounded-t-[1.75rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_96%,#020617)] p-4 shadow-[0_-20px_60px_rgba(0,0,0,0.5)] md:inset-x-auto md:left-1/2 md:top-20 md:bottom-auto md:w-[32rem] md:-translate-x-1/2 md:rounded-3xl md:shadow-[0_20px_60px_rgba(0,0,0,0.5)]" onClick={(e) => e.stopPropagation()}>
          <div className="mb-4 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">بحث ذكي</p>
              <h2 className="text-sm font-black text-[var(--text-primary)]">البحث العام</h2>
            </div>
            <button onClick={() => setShowSearch(false)} className="grid h-8 w-8 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
          <div className="relative mb-3">
            <svg viewBox="0 0 24 24" className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--accent)]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="6" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث هنا..."
              className="field-control h-12 w-full rounded-2xl bg-[var(--surface-2)] pr-10 text-sm font-black placeholder-[var(--text-muted)]"
            />
          </div>
          <p className="mb-2 px-1 text-[10px] text-[var(--text-muted)]">{searchHint}</p>
          <div className="flex-1 overflow-y-auto no-scrollbar pb-safe">
            <div className="space-y-2">
              {searchResults.map((item) => (
                <Link
                  key={item.id}
                  href={item.actionUrl}
                  onClick={() => setShowSearch(false)}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-3)]"
                >
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--accent)]/10 text-[9px] font-black text-[var(--accent)]">
                    {getTypeLabel(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="compact-clamp-1 text-xs font-black text-[var(--text-primary)]">{item.title}</p>
                    <p className="compact-clamp-1 mt-0.5 text-[10px] text-[var(--text-muted)]">{item.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS PANEL */}
      {showNotifications && (
        <div className="fixed inset-x-2 top-16 z-[70] max-h-[75vh] w-auto overflow-hidden rounded-3xl border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_96%,#020617)] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.5)] md:inset-x-auto md:left-24 md:w-[24rem]" onClick={(e) => e.stopPropagation()}>
          <div className="mb-4 flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">تنبيهات النظام</p>
              <h2 className="text-sm font-black text-[var(--text-primary)]">الإشعارات</h2>
            </div>
            <button onClick={() => setShowNotifications(false)} className="grid h-8 w-8 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
          <div className="max-h-[min(50vh,22rem)] space-y-2 overflow-y-auto no-scrollbar">
            {latestItems.length > 0 ? (
              latestItems.map((item) => (
                <div key={item.id} className="group relative rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3 hover:bg-[var(--surface-3)] transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="compact-clamp-1 text-xs font-black text-[var(--text-primary)]">{item.title}</p>
                      <p className="compact-clamp-2 mt-1 text-[10px] leading-relaxed text-[var(--text-muted)]">{item.description}</p>
                    </div>
                    <button onClick={() => markAsRead(item.id)} className="shrink-0 rounded-lg bg-[var(--surface-1)] border border-[var(--border-color)] px-2.5 py-1 text-[9px] font-bold text-[var(--text-muted)] hover:text-[var(--accent)]">
                      تحديد كمقروء
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-color)] py-8 text-[var(--text-muted)]">
                <svg viewBox="0 0 24 24" className="mb-2 h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <p className="text-[11px] font-black">لا توجد إشعارات جديدة</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PROFILE PANEL */}
      {showProfileMenu && (
        <div className="fixed inset-x-2 top-16 z-[70] overflow-hidden rounded-3xl border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_96%,#020617)] p-2 shadow-[0_20px_60px_rgba(0,0,0,0.5)] md:inset-x-auto md:left-4 md:w-[18rem]" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-3 border-b border-[var(--border-color)] p-3 pb-4">
            <UserAvatar name={user?.name ?? "ضيف"} imageUrl={user?.profileImageUrl} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-black text-[var(--text-primary)]">{user?.name ?? "ضيف"}</p>
              <p className="truncate text-[10px] font-bold text-[var(--accent)]">{user?.role ?? "غير مسجل"}</p>
              <p className="truncate text-[9px] text-[var(--text-muted)]">حالة الحساب: نشط</p>
            </div>
            <button onClick={() => setShowProfileMenu(false)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
          <div className="mt-2 flex flex-col p-1 gap-1">
            <Link href="/account-status" onClick={closeOverlays} className="flex items-center gap-3 rounded-xl p-2.5 text-xs font-black text-[var(--text-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]">
              <NavIcon name="users" className="h-4 w-4" />
              حسابي الشخصي
            </Link>
            <Link href="/settings" onClick={closeOverlays} className="flex items-center gap-3 rounded-xl p-2.5 text-xs font-black text-[var(--text-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]">
              <NavIcon name="settings" className="h-4 w-4" />
              تفضيلات النظام
            </Link>
            <button onClick={() => void handleLogout()} className="mt-1 flex w-full items-center gap-3 rounded-xl bg-rose-500/10 p-2.5 text-xs font-black text-rose-400 hover:bg-rose-500/20">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 8l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" /><path d="M18 12H9" strokeLinecap="round" /><path d="M10 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3" strokeLinecap="round" /></svg>
              تسجيل الخروج
            </button>
          </div>
        </div>
      )}

      {/* QUICK SETTINGS PANEL */}
      {showQuickSettings && (
        <div className="fixed inset-x-0 bottom-0 z-[70] md:inset-x-auto md:left-4 md:top-20 md:bottom-auto" onClick={(e) => e.stopPropagation()}>
          <TopNavQuickSettings onClose={() => setShowQuickSettings(false)} />
        </div>
      )}
    </>
  );
}
