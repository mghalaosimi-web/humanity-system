"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";

export default function PatientsFinancePage() {
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const res = await fetch("/api/finance/summary");
      const data = await res.json();
      if (res.ok) {
        setSummary(data.data);
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError("Failed to fetch finance summary.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <ProtectedPage section="finance">
        <div className="p-8 text-center text-slate-400">جارٍ تحميل البيانات المالية...</div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="finance">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-sm font-semibold text-emerald-300">النظام المالي للمرضى</p>
          <h1 className="mt-2 text-3xl font-black text-white">إدارة اعتمادات ومصروفات الحالات</h1>
          <p className="mt-3 text-slate-300">
            متابعة شاملة للسقوف المالية، الاعتمادات المتوفرة، والمصروفات المستهلكة.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-red-300">
            {error}
          </div>
        )}

        {summary && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p className="text-sm text-slate-400 font-semibold mb-2">إجمالي الاعتمادات</p>
                <p className="text-3xl font-black text-white">{summary.totalApproved} <span className="text-sm text-slate-500">ريال</span></p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p className="text-sm text-slate-400 font-semibold mb-2">إجمالي المصروفات</p>
                <p className="text-3xl font-black text-emerald-400">{summary.totalSpent} <span className="text-sm text-emerald-500/50">ريال</span></p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p className="text-sm text-slate-400 font-semibold mb-2">المتبقي المتوفر</p>
                <p className="text-3xl font-black text-amber-400">{summary.remaining} <span className="text-sm text-amber-500/50">ريال</span></p>
              </div>
            </div>

            {summary.alerts && summary.alerts.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xl font-bold text-white mb-4">التنبيهات المالية العاجلة</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {summary.alerts.map((alert: any, idx: number) => (
                    <div key={idx} className={`rounded-xl border p-4 flex justify-between items-center ${alert.type === 'danger' ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'}`}>
                      <span><strong>{alert.case}:</strong> {alert.message}</span>
                      <a href={`/patients/${alert.id}`} className="text-xs underline">عرض الحالة</a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h2 className="text-xl font-bold text-white mb-6 border-b border-white/10 pb-4">أحدث الاعتمادات المضافة</h2>
                <div className="space-y-4">
                  {summary.recentApprovals.map((a: any) => (
                    <div key={a.id} className="flex justify-between items-center bg-slate-900/50 p-4 rounded-xl border border-white/5">
                      <div>
                        <p className="font-bold text-slate-200">{a.patientCase?.patient?.fullName} - {a.type}</p>
                        <p className="text-xs text-slate-400 mt-1">{a.approvalNumber}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-emerald-400">{a.amount} ريال</p>
                        <p className="text-xs text-slate-500 mt-1">{new Date(a.createdAt).toLocaleDateString('ar-YE')}</p>
                      </div>
                    </div>
                  ))}
                  {summary.recentApprovals.length === 0 && (
                    <p className="text-center text-slate-500 py-4">لا توجد اعتمادات حديثة</p>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <h2 className="text-xl font-bold text-white mb-6 border-b border-white/10 pb-4">أحدث المصروفات المنجزة</h2>
                <div className="space-y-4">
                  {summary.recentExpenses.map((e: any) => (
                    <div key={e.id} className="flex justify-between items-center bg-slate-900/50 p-4 rounded-xl border border-white/5">
                      <div>
                        <p className="font-bold text-slate-200">{e.patientCase?.patient?.fullName} - {e.category}</p>
                        <p className="text-xs text-slate-400 mt-1">{e.description || 'مصروف عام'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-amber-400">{e.total} ريال</p>
                        <p className="text-xs text-slate-500 mt-1">{new Date(e.createdAt).toLocaleDateString('ar-YE')}</p>
                      </div>
                    </div>
                  ))}
                  {summary.recentExpenses.length === 0 && (
                    <p className="text-center text-slate-500 py-4">لا توجد مصروفات حديثة</p>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </ProtectedPage>
  );
}
