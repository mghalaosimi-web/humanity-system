"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";

type NotificationRecord = {
  id: number;
  title: string;
  message: string;
  type: string;
  module: string;
  priority: string;
  isRead: boolean;
  createdAt: string;
  actionUrl: string | null;
};

const TEXT = {
  heading: "الإشعارات والمتابعة",
  subtitle: "كل التنبيهات المرتبطة بالمرضى والحالات والسجناء والمالية تظهر هنا مع روابط سريعة إلى السجل المرتبط.",
  center: "مركز التنبيهات",
  markAll: "تعليم الكل كمقروء",
  total: "إجمالي الإشعارات",
  unread: "غير المقروءة",
  filtered: "الظاهرة الآن",
  allStatuses: "كل الحالات",
  unreadOnly: "غير المقروء فقط",
  readOnly: "المقروء فقط",
  allModules: "كل الوحدات",
  patients: "المرضى",
  cases: "الحالات",
  prisoners: "السجناء",
  finance: "المالية",
  pharmacy: "الصيدلية",
  system: "النظام",
  loading: "جاري تحميل الإشعارات...",
  loadError: "تعذر تحميل الإشعارات.",
  noResults: "لا توجد إشعارات مطابقة",
  noResultsDesc: "جرّب تغيير الفلاتر أو انتظر وصول إشعارات جديدة.",
  openDetails: "فتح التفاصيل",
  markRead: "تعليم كمقروء",
  new: "جديد",
  low: "منخفضة",
  medium: "متوسطة",
  high: "مرتفعة",
} as const;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterModule, setFilterModule] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [busyId, setBusyId] = useState<number | "all" | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const payload = (await response.json()) as { data?: NotificationRecord[]; error?: string };

      if (!response.ok) {
        throw new Error(payload.error || TEXT.loadError);
      }

      setNotifications(Array.isArray(payload.data) ? payload.data : []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : TEXT.loadError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchNotifications]);

  const handleMarkRead = async (id: number) => {
    setBusyId(id);
    try {
      const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
      if (!response.ok) {
        throw new Error(TEXT.loadError);
      }
      setNotifications((current) => current.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : TEXT.loadError);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setBusyId("all");
    try {
      const response = await fetch("/api/notifications/read-all", { method: "PATCH" });
      if (!response.ok) {
        throw new Error(TEXT.loadError);
      }
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : TEXT.loadError);
    } finally {
      setBusyId(null);
    }
  };

  const filteredNotifications = useMemo(
    () =>
      notifications.filter((item) => {
        if (filterModule && item.module !== filterModule) return false;
        if (filterStatus === "unread" && item.isRead) return false;
        if (filterStatus === "read" && !item.isRead) return false;
        return true;
      }),
    [filterModule, filterStatus, notifications],
  );

  const unreadCount = notifications.filter((item) => !item.isRead).length;

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-3">
        <section className="hero-panel">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">{TEXT.center}</p>
              <h1 className="mt-1 text-lg font-black">{TEXT.heading}</h1>
              <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">{TEXT.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              disabled={busyId === "all" || unreadCount === 0}
              className="rounded-[1rem] border border-[var(--accent)]/30 px-4 py-2.5 text-xs font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {TEXT.markAll}
            </button>
          </div>
        </section>

        <section className="grid grid-cols-3 gap-2">
          <StatCard title={TEXT.total} value={notifications.length} />
          <StatCard title={TEXT.unread} value={unreadCount} />
          <StatCard title={TEXT.filtered} value={filteredNotifications.length} />
        </section>

        <section className="glass-panel space-y-3">
          <div className="grid gap-2 md:grid-cols-2">
            <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} className="field-control">
              <option value="all">{TEXT.allStatuses}</option>
              <option value="unread">{TEXT.unreadOnly}</option>
              <option value="read">{TEXT.readOnly}</option>
            </select>
            <select value={filterModule} onChange={(event) => setFilterModule(event.target.value)} className="field-control">
              <option value="">{TEXT.allModules}</option>
              <option value="patients">{TEXT.patients}</option>
              <option value="cases">{TEXT.cases}</option>
              <option value="prisoners">{TEXT.prisoners}</option>
              <option value="finance">{TEXT.finance}</option>
              <option value="pharmacy">{TEXT.pharmacy}</option>
              <option value="system">{TEXT.system}</option>
            </select>
          </div>

          {loading ? <LoadingBlock label={TEXT.loading} /> : null}
          {error ? <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-300">{error}</div> : null}

          {!loading && !error ? (
            filteredNotifications.length === 0 ? (
              <EmptyState title={TEXT.noResults} description={TEXT.noResultsDesc} />
            ) : (
              <div className="grid gap-2">
                {filteredNotifications.map((item) => (
                  <MobileListCard
                    key={item.id}
                    defaultOpen={false}
                    title={item.title}
                    subtitle={item.message}
                    meta={`${translateModule(item.module)} • ${new Date(item.createdAt).toLocaleString("ar-YE")}`}
                    statusBadge={
                      <div className="flex flex-wrap gap-1">
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] font-black text-[var(--text-soft)]">
                          {translatePriority(item.priority)}
                        </span>
                        {!item.isRead ? (
                          <span className="rounded-full bg-[var(--accent)] px-2 py-1 text-[10px] font-black text-slate-950">
                            {TEXT.new}
                          </span>
                        ) : null}
                      </div>
                    }
                    details={
                      <div className="space-y-3">
                        <div className="rounded-[0.95rem] border border-white/10 bg-white/[0.03] p-3 text-[12px] leading-6 text-[var(--text-soft)]">
                          {item.message}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.actionUrl ? (
                            <Link
                              href={item.actionUrl}
                              onClick={() => void handleMarkRead(item.id)}
                              className="rounded-[0.9rem] border border-[var(--accent)]/30 px-3 py-2 text-xs font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10"
                            >
                              {TEXT.openDetails}
                            </Link>
                          ) : null}
                          {!item.isRead ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkRead(item.id)}
                              disabled={busyId === item.id}
                              className="rounded-[0.9rem] border border-emerald-500/30 px-3 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-50"
                            >
                              {TEXT.markRead}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    }
                  />
                ))}
              </div>
            )
          ) : null}
        </section>
      </div>
    </ProtectedPage>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="glass-panel p-4">
      <p className="compact-clamp-2 text-[11px] text-[var(--text-muted)]">{title}</p>
      <h2 className="mt-2 text-xl font-black">{value}</h2>
    </div>
  );
}

function translateModule(module: string) {
  if (module === "patients") return TEXT.patients;
  if (module === "cases") return TEXT.cases;
  if (module === "prisoners") return TEXT.prisoners;
  if (module === "finance") return TEXT.finance;
  if (module === "pharmacy") return TEXT.pharmacy;
  if (module === "system") return TEXT.system;
  return module || TEXT.system;
}

function translatePriority(priority: string) {
  const value = priority.toLowerCase();
  if (value.includes("high")) return TEXT.high;
  if (value.includes("medium")) return TEXT.medium;
  if (value.includes("low")) return TEXT.low;
  return priority;
}
