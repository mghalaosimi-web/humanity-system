"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import ProtectedPage from "@/components/layout/protected-page";

export default function SingleCaseReportPage() {
  const params = useParams();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const res = await fetch(`/api/reports/single-case/${params.id}`);
        if (res.ok) {
          const json = await res.json();
          setData(json.data);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    if (params.id) fetchReport();
  }, [params.id]);

  if (loading) return <ProtectedPage section="reports"><div className="py-20 text-center text-sky-400">جارٍ إعداد التقرير الشامل...</div></ProtectedPage>;
  if (!data) return <ProtectedPage section="reports"><div className="py-20 text-center text-rose-500">لم يتم العثور على الحالة</div></ProtectedPage>;

  return (
    <ProtectedPage section="reports">
      <div className="mx-auto max-w-5xl py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <button onClick={() => router.back()} className="text-sm text-slate-400 hover:text-white mb-2">&larr; العودة للتقارير</button>
            <h1 className="text-3xl font-black text-white">تقرير حالة مفصل #{data.id}</h1>
            <p className="mt-2 text-slate-400">جميع السجلات والاعتمادات والخدمات المرتبطة بهذه الحالة.</p>
          </div>
          <button className="rounded-xl border border-sky-500 bg-sky-500/10 px-6 py-3 font-bold text-sky-400 hover:bg-sky-500 hover:text-white transition">
            طباعة التقرير (PDF)
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6">
            <h3 className="text-lg font-bold text-white border-b border-white/10 pb-2 mb-4">بيانات المريض</h3>
            <div className="space-y-2 text-sm">
              <p><span className="text-slate-400 inline-block w-24">الاسم:</span> <span className="font-bold text-white">{data.patient.fullName}</span></p>
              <p><span className="text-slate-400 inline-block w-24">رقم الهاتف:</span> <span className="text-white">{data.patient.phone}</span></p>
              <p><span className="text-slate-400 inline-block w-24">العمر/الجنس:</span> <span className="text-white">{data.patient.age} / {data.patient.gender}</span></p>
            </div>
          </div>
          
          <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-6">
            <h3 className="text-lg font-bold text-white border-b border-white/10 pb-2 mb-4">بيانات الحالة</h3>
            <div className="space-y-2 text-sm">
              <p><span className="text-slate-400 inline-block w-24">النوع:</span> <span className="font-bold text-white">{data.caseType}</span></p>
              <p><span className="text-slate-400 inline-block w-24">التشخيص:</span> <span className="text-white">{data.diagnosis}</span></p>
              <p><span className="text-slate-400 inline-block w-24">المستشفى:</span> <span className="text-white">{data.hospital}</span></p>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-6 text-center">
             <p className="text-sm text-sky-400 mb-2">الاعتمادات المالية</p>
             <p className="text-2xl font-black text-sky-500">{data.approvedAmount.toLocaleString()} ريال</p>
          </div>
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
             <p className="text-sm text-rose-400 mb-2">إجمالي المصروفات</p>
             <p className="text-2xl font-black text-rose-500">{data.spentAmount.toLocaleString()} ريال</p>
          </div>
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
             <p className="text-sm text-emerald-400 mb-2">المتبقي</p>
             <p className="text-2xl font-black text-emerald-500">{(data.approvedAmount - data.spentAmount).toLocaleString()} ريال</p>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 mb-8">
          <h3 className="text-xl font-bold text-white mb-6">سجل المصروفات (Expenses)</h3>
          {data.expenses && data.expenses.length > 0 ? (
            <div className="space-y-3">
              {data.expenses.map((exp: any) => (
                <div key={exp.id} className="flex justify-between items-center border-b border-white/5 pb-3">
                   <div>
                     <p className="font-bold text-slate-300">{exp.description}</p>
                     <p className="text-xs text-slate-500">{new Date(exp.createdAt).toLocaleDateString("ar-YE")} - {exp.category}</p>
                   </div>
                   <div className="text-rose-400 font-bold">{exp.amount.toLocaleString()} ريال</div>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500">لا يوجد مصروفات مسجلة.</p>}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
          <h3 className="text-xl font-bold text-white mb-6">السجل الزمني للعمليات (Timeline)</h3>
          {data.timelines && data.timelines.length > 0 ? (
            <div className="space-y-6">
              {data.timelines.map((tl: any) => (
                <div key={tl.id} className="relative pl-6 border-r-2 border-sky-500/30 pr-4">
                  <div className="absolute top-1.5 -right-[5px] h-2 w-2 rounded-full bg-sky-500"></div>
                  <p className="text-sm font-bold text-white">{tl.action}</p>
                  <p className="text-sm text-slate-400 mt-1">{tl.description}</p>
                  <p className="text-xs text-slate-500 mt-1">{new Date(tl.createdAt).toLocaleString("ar-YE")} - بواسطة: {tl.createdBy?.name || 'النظام'}</p>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500">لا يوجد سجل زمني.</p>}
        </div>

      </div>
    </ProtectedPage>
  );
}
