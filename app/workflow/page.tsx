"use client";

import { useState, useEffect } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function WorkflowPage() {
  const { user } = useCurrentUser();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending"); // pending, approved, rejected
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workflow?status=${filter}`);
      if (res.ok) {
        const json = await res.json();
        setEvents(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [filter]);

  const handleResolve = async (id: number, action: "approve" | "reject") => {
    setResolvingId(id);
    try {
      const res = await fetch(`/api/workflow/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolutionNote })
      });
      if (res.ok) {
        setEvents(events.filter(e => e.id !== id));
        setResolutionNote("");
      } else {
        const data = await res.json();
        alert(data.error || "فشل المعالجة");
      }
    } catch (e) {
      alert("خطأ في الاتصال");
    } finally {
      setResolvingId(null);
    }
  };

  if (!user) return null;

  return (
    <ProtectedPage section="workflow">
      <div className="mx-auto max-w-5xl py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-white">مركز الصلاحيات الذكي (Workflow)</h1>
          <p className="mt-2 text-slate-400">إدارة الاستثناءات والعمليات التي تتطلب موافقة الإدارة لضمان سير العمل بلا مركزية قاتلة.</p>
        </div>

        <div className="flex gap-4 mb-8">
          <button 
            onClick={() => setFilter("pending")}
            className={`px-6 py-3 font-bold rounded-xl transition-colors ${filter === "pending" ? "bg-amber-500 text-slate-900" : "bg-slate-800 text-slate-400 hover:text-white"}`}
          >
            بانتظار الموافقة
          </button>
          <button 
            onClick={() => setFilter("approved")}
            className={`px-6 py-3 font-bold rounded-xl transition-colors ${filter === "approved" ? "bg-emerald-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}
          >
            تمت الموافقة
          </button>
          <button 
            onClick={() => setFilter("rejected")}
            className={`px-6 py-3 font-bold rounded-xl transition-colors ${filter === "rejected" ? "bg-rose-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white"}`}
          >
            مرفوضة
          </button>
        </div>

        {loading ? (
          <div className="text-center py-20 text-sky-400 animate-pulse font-bold">جارٍ جلب الطلبات...</div>
        ) : events.length === 0 ? (
          <div className="text-center py-20 bg-slate-900 border border-white/5 rounded-3xl">
            <h3 className="text-xl font-bold text-slate-400 mb-2">لا توجد طلبات</h3>
            <p className="text-slate-500">لا يوجد أي عمليات {filter === 'pending' ? 'بانتظار الموافقة' : 'بهذه الحالة'}.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((ev) => (
              <div key={ev.id} className="bg-slate-900 border border-white/10 p-6 rounded-2xl flex flex-col md:flex-row gap-6 items-start md:items-center">
                
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-sky-500/10 text-sky-400 text-xs font-bold rounded-lg uppercase tracking-wider">
                      {ev.type}
                    </span>
                    <span className="text-sm text-slate-400">
                      بواسطة: <strong className="text-white">{ev.triggeredByName || 'غير معروف'}</strong>
                    </span>
                    <span className="text-sm text-slate-500">
                      {new Date(ev.createdAt).toLocaleString('ar-YE')}
                    </span>
                  </div>
                  
                  <h3 className="text-xl font-bold text-white">{ev.action}</h3>
                  <p className="text-rose-300 font-bold bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">
                    سبب التصعيد: {ev.reason}
                  </p>

                  {filter !== "pending" && (
                    <div className="mt-4 p-3 bg-slate-800 rounded-xl border border-white/5">
                      <p className="text-sm text-slate-300">
                        <strong>القرار بواسطة:</strong> {ev.resolvedByName || 'غير معروف'}
                      </p>
                      <p className="text-sm text-slate-300 mt-1">
                        <strong>ملاحظة القرار:</strong> {ev.resolutionNote || 'بدون ملاحظات'}
                      </p>
                    </div>
                  )}
                </div>

                {filter === "pending" && (
                  <div className="flex flex-col gap-3 w-full md:w-64 shrink-0">
                    <input 
                      type="text" 
                      placeholder="ملاحظات (اختياري)..."
                      value={resolutionNote}
                      onChange={e => setResolutionNote(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-sky-500"
                    />
                    <div className="flex gap-2">
                      <button 
                        disabled={resolvingId === ev.id}
                        onClick={() => handleResolve(ev.id, "approve")}
                        className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-50"
                      >
                        {resolvingId === ev.id ? "..." : "اعتماد وتمرير"}
                      </button>
                      <button 
                        disabled={resolvingId === ev.id}
                        onClick={() => handleResolve(ev.id, "reject")}
                        className="flex-1 bg-rose-500 hover:bg-rose-400 text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-50"
                      >
                        {resolvingId === ev.id ? "..." : "رفض"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </ProtectedPage>
  );
}
