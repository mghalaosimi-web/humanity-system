"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";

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

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterModule, setFilterModule] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const fetchNotifications = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const payload = (await response.json()) as {
        data?: NotificationRecord[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "تعذر تحميل الإشعارات.");
      }

      setNotifications(payload.data ?? []);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "تعذر تحميل الإشعارات.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotifications();
  }, []);

  const handleMarkRead = async (id: number) => {
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    await fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    await fetch("/api/notifications/read-all", { method: "PATCH" });
    await fetchNotifications();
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
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">مركز التنبيهات</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">الإشعارات والمتابعة</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                كل التنبيهات المرتبطة بالحالات والمرضى والسجناء والمالية تظهر هنا مع روابط
                الانتقال إلى السجل المرتبط.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="rounded-2xl border border-[var(--accent)]/30 px-5 py-3 text-sm font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10"
            >
              تعليم الكل كمقروء
            </button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard title="إجمالي الإشعارات" value={notifications.length} />
          <StatCard title="غير المقروءة" value={unreadCount} />
          <StatCard title="المفلترة حاليًا" value={filteredNotifications.length} />
        </section>

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row">
            <select
              value={filterStatus}
              onChange={(event) => setFilterStatus(event.target.value)}
              className={fieldClass}
            >
              <option value="all">كل الحالات</option>
              <option value="unread">غير المقروء فقط</option>
              <option value="read">المقروء فقط</option>
            </select>
            <select
              value={filterModule}
              onChange={(event) => setFilterModule(event.target.value)}
              className={fieldClass}
            >
              <option value="">كل الوحدات</option>
              <option value="patients">المرضى</option>
              <option value="cases">الحالات</option>
              <option value="prisoners">السجناء</option>
              <option value="finance">المالية</option>
              <option value="pharmacy">الصيدلية</option>
              <option value="system">النظام</option>
            </select>
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل الإشعارات..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6 space-y-4">
              {filteredNotifications.length === 0 ? (
                <EmptyState
                  title="لا توجد إشعارات مطابقة"
                  description="جرّب تغيير الفلاتر أو انتظر وصول إشعارات جديدة."
                />
              ) : (
                filteredNotifications.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-[1.75rem] border p-5 transition ${
                      item.isRead
                        ? "border-[var(--border-color)] bg-[var(--surface-2)] opacity-80"
                        : "border-[var(--accent)]/20 bg-[var(--surface-1)]"
                    }`}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[var(--border-color)] px-3 py-1 text-[11px] font-black text-[var(--muted)]">
                            {item.module}
                          </span>
                          <span className="rounded-full border border-[var(--border-color)] px-3 py-1 text-[11px] font-black">
                            {item.priority}
                          </span>
                          {!item.isRead ? (
                            <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-black text-slate-950">
                              جديد
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-3 text-xl font-black">{item.title}</h3>
                        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{item.message}</p>
                        <p className="mt-3 text-xs text-[var(--muted)]">
                          {new Date(item.createdAt).toLocaleString("ar-YE")}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {item.actionUrl ? (
                          <Link
                            href={item.actionUrl}
                            onClick={() => void handleMarkRead(item.id)}
                            className="rounded-xl border border-[var(--accent)]/30 px-3 py-2 text-xs font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10"
                          >
                            فتح التفاصيل
                          </Link>
                        ) : null}
                        {!item.isRead ? (
                          <button
                            type="button"
                            onClick={() => void handleMarkRead(item.id)}
                            className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/10"
                          >
                            تعليم كمقروء
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </section>
      </div>
    </ProtectedPage>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 lg:max-w-xs";
