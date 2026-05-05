"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import ProtectedPage from "@/components/layout/protected-page";

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);

  const fetchData = async (tab: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (dateRange.start) qs.append("startDate", dateRange.start);
      if (dateRange.end) qs.append("endDate", dateRange.end);
      
      const res = await fetch(`/api/reports/${tab === 'overview' ? 'overview' : tab}?${qs.toString()}`);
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

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/search?q=${searchQuery}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "search") fetchData(activeTab);
  }, [activeTab, dateRange]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <ProtectedPage section="reports">
      <div className="mx-auto max-w-7xl py-8 print:p-0">
        <div className="flex items-center justify-between mb-8 print:hidden">
          <div>
            <h1 className="text-3xl font-black text-white">نظام التقارير المؤسسي</h1>
            <p className="mt-2 text-slate-400">تحليلات متقدمة، تقارير مالية وطبية، ومحرك بحث ذكي.</p>
          </div>
          <div className="flex gap-3">
            <button onClick={handlePrint} className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10">
              🖨️ طباعة التقرير
            </button>
            <input 
              type="date" 
              value={dateRange.start} 
              onChange={e => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500 text-sm"
            />
            <span className="text-slate-500 self-center">إلى</span>
            <input 
              type="date" 
              value={dateRange.end} 
              onChange={e => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500 text-sm"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-6 scrollbar-hide print:hidden">
          {[
            { id: "overview", label: "نظرة عامة" },
            { id: "search", label: "محرك البحث" },
            { id: "finance", label: "التقارير المالية" },
            { id: "pharmacy", label: "التقارير الصيدلانية" },
            { id: "services", label: "تحليل الخدمات" },
            { id: "cases", label: "إحصائيات الحالات" },
            { id: "transfers", label: "تقارير التحويل" },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-2xl px-6 py-3 text-sm font-bold transition-all ${
                activeTab === tab.id 
                  ? "bg-sky-500 text-white shadow-lg shadow-sky-500/20" 
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading && <div className="py-10 text-center text-sky-400">جارٍ جلب البيانات...</div>}

        {!loading && activeTab === "overview" && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <StatCard label="إجمالي المرضى" value={data.totalPatients} />
              <StatCard label="إجمالي الحالات" value={data.totalCases} />
              <StatCard label="الاعتمادات" value={data.totalApproved} isCurrency />
              <StatCard label="المصروفات" value={data.totalSpent} isCurrency color="rose" />
              <StatCard label="المتبقي" value={data.totalRemaining} isCurrency color="emerald" />
            </div>
            <div className="grid md:grid-cols-2 gap-6 mt-8">
               <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-8 min-h-[300px] flex items-center justify-center">
                 <p className="text-slate-500">رسم بياني لتوزيع المصروفات سيظهر هنا</p>
               </div>
               <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-8 min-h-[300px] flex items-center justify-center">
                 <p className="text-slate-500">رسم بياني لحركة الحالات سيظهر هنا</p>
               </div>
            </div>
          </div>
        )}

        {!loading && activeTab === "finance" && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="متوسط تكلفة الحالة" value={data.averageCostPerCase} isCurrency />
              <StatCard label="إجمالي الاعتماد" value={data.totalApproved} isCurrency />
              <StatCard label="إجمالي المنفق" value={data.totalSpent} isCurrency color="rose" />
              <StatCard label="الفائض" value={data.surplus} isCurrency color="emerald" />
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h3 className="text-xl font-bold text-white mb-4">أعلى الحالات تكلفة</h3>
              <div className="space-y-3">
                {data.topCases.map((c: any) => (
                  <div key={c.id} className="flex justify-between items-center p-3 rounded-xl bg-slate-800/50 border border-white/5">
                    <div>
                      <p className="font-bold text-white">{c.patient.fullName}</p>
                      <p className="text-xs text-slate-400">{c.hospital} - {c.caseType}</p>
                    </div>
                    <p className="font-black text-rose-500">{c.spentAmount.toLocaleString()} ريال</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!loading && activeTab === "pharmacy" && data && (
          <div className="space-y-6">
             <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="عدد الوصفات" value={data.totalPrescriptions} />
                <StatCard label="صرف مباشر" value={data.totalExternalDispenses} />
                <StatCard label="تكلفة الصرف المباشر" value={data.totalExternalCost} isCurrency />
                <StatCard label="تكلفة صرف الحالات" value={data.totalInternalCost} isCurrency color="rose" />
             </div>
             <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
               <h3 className="text-xl font-bold text-white mb-4">أكثر الأدوية استخداماً</h3>
               <div className="space-y-3">
                 {data.topMedicines.map((m: any) => (
                   <div key={m.name} className="flex justify-between items-center p-3 rounded-xl bg-slate-800/50 border border-white/5">
                     <p className="font-bold text-white">{m.name}</p>
                     <p className="font-black text-sky-400">{m.count} وحدة</p>
                   </div>
                 ))}
               </div>
             </div>
          </div>
        )}

        {!loading && activeTab === "search" && (
          <div className="space-y-6">
            <form onSubmit={handleSearch} className="flex gap-4 print:hidden">
              <input
                type="text"
                placeholder="ابحث بالاسم، رقم الهاتف، التشخيص، رقم الحالة..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="flex-1 rounded-2xl border border-white/10 bg-slate-900 px-6 py-4 text-lg text-white outline-none focus:border-sky-500"
              />
              <button type="submit" className="rounded-2xl bg-sky-500 px-8 py-4 font-bold text-white hover:bg-sky-600 transition">
                بحث
              </button>
            </form>
            <div className="grid gap-4 mt-8">
              {searchResults.map(result => (
                <div key={result.id} className="rounded-3xl border border-white/10 bg-white/5 p-6 hover:border-sky-500/50 transition">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-bold text-white">{result.patient.fullName}</h3>
                      <p className="text-slate-400 mt-1">حالة #{result.id} | {result.hospital} | {result.diagnosis}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-slate-400">إجمالي الصرف</p>
                      <p className="text-xl font-black text-rose-500">{result.spentAmount.toLocaleString()} ريال</p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2 print:hidden">
                     <Link href={`/reports/case/${result.id}`} className="rounded-xl border border-sky-500/30 px-4 py-2 text-xs font-bold text-sky-400 hover:bg-sky-500/10">
                       عرض التقرير التفصيلي
                     </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ProtectedPage>
  );
}

function StatCard({ label, value, isCurrency, color }: { label: string; value: any; isCurrency?: boolean; color?: string }) {
  const textColor = color === 'rose' ? 'text-rose-500' : color === 'emerald' ? 'text-emerald-500' : 'text-white';
  const valColor = isCurrency ? (color === 'rose' ? 'text-rose-500' : color === 'emerald' ? 'text-emerald-500' : 'text-sky-500') : 'text-white';
  
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
      <p className="text-sm text-slate-400 mb-1">{label}</p>
      <p className={`text-2xl font-black ${valColor}`}>
        {isCurrency ? value?.toLocaleString() : value} {isCurrency && <span className="text-xs">ريال</span>}
      </p>
    </div>
  );
}
