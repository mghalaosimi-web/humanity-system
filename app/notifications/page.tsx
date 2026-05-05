"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/protected-page";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterModule, setFilterModule] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      const data = await res.json();
      setNotifications(data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    await fetch(`/api/notifications/read-all`, { method: "PATCH" });
    fetchNotifications();
  };

  const filtered = notifications.filter(n => {
    if (filterModule && n.module !== filterModule) return false;
    if (filterStatus === "unread" && n.isRead) return false;
    if (filterStatus === "read" && !n.isRead) return false;
    return true;
  });

  const getToneColor = (type: string, priority: string) => {
    if (priority === "urgent") return "bg-red-500 text-white border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]";
    if (type === "warning" || priority === "high") return "bg-amber-500/10 text-amber-500 border-amber-500/50";
    if (type === "success") return "bg-emerald-500/10 text-emerald-500 border-emerald-500/50";
    if (type === "danger") return "bg-rose-500/10 text-rose-500 border-rose-500/50";
    return "bg-sky-500/10 text-sky-500 border-sky-500/50";
  };

  if (loading) return <ProtectedPage><div className="py-20 text-center text-white">جارٍ التحميل...</div></ProtectedPage>;

  return (
    <ProtectedPage>
      <div className="mx-auto max-w-5xl py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-black text-white">مركز الإشعارات</h1>
            <p className="mt-2 text-slate-400">تابع جميع التنبيهات والأحداث المهمة في النظام.</p>
          </div>
          <button
            onClick={handleMarkAllRead}
            className="rounded-xl border border-sky-500/30 px-4 py-2 font-bold text-sky-400 transition hover:bg-sky-500 hover:text-white"
          >
            تحديد الكل كمقروء
          </button>
        </div>

        <div className="mb-6 flex gap-4">
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500">
            <option value="all">الكل</option>
            <option value="unread">غير مقروء فقط</option>
            <option value="read">المقروءة فقط</option>
          </select>
          <select value={filterModule} onChange={e => setFilterModule(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-white outline-none focus:border-sky-500">
            <option value="">كل الوحدات</option>
            <option value="patients">المرضى</option>
            <option value="cases">الحالات المالية</option>
            <option value="finance">المالية</option>
            <option value="pharmacy">الصيدلية</option>
            <option value="system">النظام الأساسي</option>
          </select>
        </div>

        <div className="space-y-4">
          {filtered.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-12 text-center text-slate-500">
              لا توجد إشعارات مطابقة
            </div>
          ) : (
            filtered.map(n => (
              <div key={n.id} className={`flex items-start justify-between rounded-2xl border p-5 transition-all ${n.isRead ? "border-white/5 bg-slate-900/40 opacity-70" : "border-white/20 bg-slate-800"}`}>
                <div className="flex gap-4 items-start">
                  <div className={`mt-1 flex h-3 w-3 shrink-0 rounded-full ${n.isRead ? 'bg-slate-600' : 'bg-sky-500 animate-pulse'}`} />
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getToneColor(n.type, n.priority)}`}>
                        {n.module.toUpperCase()}
                      </span>
                      {n.priority === "urgent" && <span className="text-[10px] font-bold bg-red-500 text-white px-2 py-0.5 rounded-full animate-bounce">هام وعاجل</span>}
                      <span className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString("ar-YE")}</span>
                    </div>
                    <h3 className={`text-lg font-bold ${n.isRead ? 'text-slate-300' : 'text-white'}`}>{n.title}</h3>
                    <p className="mt-1 text-sm text-slate-400">{n.message}</p>
                    {n.actionUrl && (
                      <a href={n.actionUrl} className="mt-3 inline-block text-sm font-bold text-sky-400 hover:text-sky-300 hover:underline">
                        عرض التفاصيل &larr;
                      </a>
                    )}
                  </div>
                </div>
                {!n.isRead && (
                  <button onClick={() => handleMarkRead(n.id)} className="text-xs text-slate-500 hover:text-white underline">
                    تعليم كمقروء
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </ProtectedPage>
  );
}
