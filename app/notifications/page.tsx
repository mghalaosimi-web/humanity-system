"use client";

import { useEffect, useMemo, useState } from "react";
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
  const [filterModule, setFilterModule] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const fetchNotifications = async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const payload = (await response.json()) as { data?: NotificationRecord[] };
      setNotifications(payload.data ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    return () => window.clearTimeout(timerId);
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

  const getToneColor = (type: string, priority: string) => {
    if (priority === "urgent") return "bg-red-500 text-white border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]";
    if (type === "warning" || priority === "high") return "bg-amber-500/10 text-amber-500 border-amber-500/50";
    if (type === "success") return "bg-emerald-500/10 text-emerald-500 border-emerald-500/50";
    if (type === "danger") return "bg-rose-500/10 text-rose-500 border-rose-500/50";
    return "bg-sky-500/10 text-sky-500 border-sky-500/50";
  };

  return (
    <ProtectedPage section="dashboard">
      <div className="mx-auto max-w-5xl py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-white">مركز الإشعارات</h1>
            <p className="mt-2 text-slate-400">تابع جميع التنبيهات والأحداث المهمة في النظام.</p>
          </div>
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="rounded-xl border border-sky-500/30 px-4 py-2 font-bold text-sky-400 transition hover:bg-sky-500 hover:text-white"
          >
            تعليم الكل كمقروء
          </button>
        </div>

        <div className="mb-6 flex gap-4">
          <select
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
          >
            <option value="all">الكل</option>
            <option value="unread">غير المقروء فقط</option>
            <option value="read">المقروء فقط</option>
          </select>
          <select
            value={filterModule}
            onChange={(event) => setFilterModule(event.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500"
          >
            <option value="">كل الوحدات</option>
            <option value="patients">المرضى</option>
            <option value="cases">الحالات</option>
            <option value="finance">المالية</option>
            <option value="pharmacy">الصيدلية</option>
            <option value="system">النظام</option>
          </select>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-12 text-center text-white">
            جارٍ التحميل...
          </div>
        ) : (
          <div className="space-y-4">
            {filteredNotifications.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-white/5 p-12 text-center text-slate-500">
                لا توجد إشعارات مطابقة
              </div>
            ) : (
              filteredNotifications.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start justify-between rounded-2xl border p-5 transition-all ${
                    item.isRead ? "border-white/5 bg-slate-900/40 opacity-70" : "border-white/20 bg-slate-800"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`mt-1 flex h-3 w-3 shrink-0 rounded-full ${item.isRead ? "bg-slate-600" : "bg-sky-500 animate-pulse"}`} />
                    <div>
                      <div className="mb-1 flex items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getToneColor(item.type, item.priority)}`}>
                          {item.module.toUpperCase()}
                        </span>
                        {item.priority === "urgent" ? (
                          <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
                            هام وعاجل
                          </span>
                        ) : null}
                        <span className="text-xs text-slate-400">
                          {new Date(item.createdAt).toLocaleString("ar-YE")}
                        </span>
                      </div>
                      <h3 className={`text-lg font-bold ${item.isRead ? "text-slate-300" : "text-white"}`}>
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">{item.message}</p>
                      {item.actionUrl ? (
                        <a
                          href={item.actionUrl}
                          className="mt-3 inline-block text-sm font-bold text-sky-400 hover:text-sky-300 hover:underline"
                        >
                          عرض التفاصيل
                        </a>
                      ) : null}
                    </div>
                  </div>
                  {!item.isRead ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(item.id)}
                      className="text-xs text-slate-500 underline hover:text-white"
                    >
                      تعليم كمقروء
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </ProtectedPage>
  );
}
