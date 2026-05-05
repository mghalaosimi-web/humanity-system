"use client";

import { useState, useEffect } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function AuditLogPage() {
  const { user } = useCurrentUser();
  const [logs, setLogs] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [selectedLogId, setSelectedLogId] = useState<number | null>(null);
  const [logDetails, setLogDetails] = useState<any>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: page.toString(), limit: "20" });
      if (actionFilter) qs.append("action", actionFilter);
      if (moduleFilter) qs.append("module", moduleFilter);

      const res = await fetch(`/api/audit-log?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data);
        setMeta(json.meta);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionFilter, moduleFilter]);

  const viewDetails = async (id: number) => {
    setSelectedLogId(id);
    setLogDetails(null);
    try {
      const res = await fetch(`/api/audit-log/${id}`);
      if (res.ok) {
        const json = await res.json();
        setLogDetails(json.data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Permissions check
  const isManager = user?.role === "مدير النظام";
  const isOwner = user?.role === "مالك النظام";
  const isAdmin = user?.role === "نائب المدير";

  if (!user || (!isManager && !isOwner && !isAdmin)) {
    return <ProtectedPage section="activity"><div className="py-20 text-center text-rose-500">غير مصرح لك بمشاهدة هذه الصفحة</div></ProtectedPage>;
  }

  return (
    <ProtectedPage section="activity">
      <div className="mx-auto max-w-7xl py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-white">سجل العمليات المتقدم</h1>
          <p className="mt-2 text-slate-400">تتبع مفصل لجميع الإجراءات داخل النظام.</p>
        </div>

        <div className="flex flex-wrap gap-4 mb-6">
          <select 
            value={actionFilter} 
            onChange={e => { setActionFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500"
          >
            <option value="">كل العمليات</option>
            <option value="CREATE">إضافة</option>
            <option value="UPDATE">تعديل</option>
            <option value="DELETE">حذف</option>
            <option value="APPROVE">اعتماد</option>
            <option value="LOGIN">دخول</option>
            <option value="EMERGENCY_ACCESS">دخول طوارئ</option>
            <option value="SETTINGS_CHANGE">تغيير إعدادات</option>
          </select>

          <select 
            value={moduleFilter} 
            onChange={e => { setModuleFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500"
          >
            <option value="">كل الوحدات</option>
            <option value="patients">المرضى</option>
            <option value="finance">المالية</option>
            <option value="pharmacy">الصيدلية</option>
            <option value="system">النظام</option>
            <option value="users">المستخدمين</option>
          </select>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Table Area */}
          <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-white/5 overflow-hidden">
             {loading ? (
               <div className="py-20 text-center text-sky-400 animate-pulse">جارٍ تحميل السجل...</div>
             ) : (
               <>
                 <div className="overflow-x-auto">
                   <table className="w-full text-right">
                     <thead className="bg-white/5 text-sm text-slate-400">
                       <tr>
                         <th className="p-4 font-bold border-b border-white/10">العملية</th>
                         <th className="p-4 font-bold border-b border-white/10">الوحدة</th>
                         <th className="p-4 font-bold border-b border-white/10">التفاصيل</th>
                         <th className="p-4 font-bold border-b border-white/10">المنفذ</th>
                         <th className="p-4 font-bold border-b border-white/10">الوقت</th>
                         <th className="p-4 font-bold border-b border-white/10"></th>
                       </tr>
                     </thead>
                     <tbody className="text-sm">
                       {logs.map((log) => (
                         <tr key={log.id} className={`border-b border-white/5 hover:bg-white/5 transition ${selectedLogId === log.id ? 'bg-white/10' : ''}`}>
                           <td className="p-4">
                             <span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${
                               log.action === 'DELETE' || log.action === 'EMERGENCY_ACCESS' ? 'bg-rose-500/20 text-rose-400' :
                               log.action === 'CREATE' || log.action === 'APPROVE' ? 'bg-emerald-500/20 text-emerald-400' :
                               'bg-sky-500/20 text-sky-400'
                             }`}>
                               {log.action}
                             </span>
                           </td>
                           <td className="p-4 text-slate-300 font-bold">{log.module}</td>
                           <td className="p-4 text-slate-400 truncate max-w-[200px]">{log.description}</td>
                           <td className="p-4 text-slate-300">{log.userName || 'النظام'}</td>
                           <td className="p-4 text-slate-500 text-xs" dir="ltr">{new Date(log.createdAt).toLocaleString('ar-YE')}</td>
                           <td className="p-4">
                             <button onClick={() => viewDetails(log.id)} className="text-sky-500 hover:text-sky-400 underline text-xs">
                               التفاصيل
                             </button>
                           </td>
                         </tr>
                       ))}
                     </tbody>
                   </table>
                 </div>
                 {meta && meta.totalPages > 1 && (
                   <div className="flex items-center justify-between p-4 border-t border-white/10">
                     <button 
                       disabled={page === 1}
                       onClick={() => setPage(p => p - 1)}
                       className="px-4 py-2 text-sm text-slate-300 disabled:opacity-50"
                     >
                       السابق
                     </button>
                     <span className="text-sm text-slate-500">صفحة {page} من {meta.totalPages}</span>
                     <button 
                       disabled={page === meta.totalPages}
                       onClick={() => setPage(p => p + 1)}
                       className="px-4 py-2 text-sm text-slate-300 disabled:opacity-50"
                     >
                       التالي
                     </button>
                   </div>
                 )}
               </>
             )}
          </div>

          {/* Details Area */}
          <div className="rounded-3xl border border-white/10 bg-slate-900/50 p-6">
            <h3 className="text-xl font-bold text-white mb-6 border-b border-white/10 pb-4">تفاصيل العملية</h3>
            {!selectedLogId ? (
              <p className="text-slate-500 text-center py-10">اختر عملية من الجدول لعرض التفاصيل الكاملة.</p>
            ) : !logDetails ? (
              <p className="text-sky-500 text-center py-10 animate-pulse">جارٍ الجلب...</p>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-slate-500 mb-1">وصف العملية</p>
                  <p className="text-white font-bold">{logDetails.description}</p>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                  <div>
                    <p className="text-slate-500 mb-1">المعرف (ID)</p>
                    <p className="text-white font-mono">{logDetails.entityId || '-'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">اسم الكيان</p>
                    <p className="text-white">{logDetails.entityName || '-'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4">
                  <div>
                    <p className="text-slate-500 mb-1">المنفذ</p>
                    <p className="text-white">{logDetails.userName || 'النظام'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 mb-1">IP Address</p>
                    <p className="text-white font-mono text-xs">{logDetails.ipAddress || '-'}</p>
                  </div>
                </div>
                
                {logDetails.oldValues && (
                  <div className="border-t border-white/5 pt-4">
                    <p className="text-rose-400 mb-2 font-bold">القيم القديمة (Old Values)</p>
                    <pre className="bg-black/50 p-4 rounded-xl text-xs text-rose-300 overflow-x-auto whitespace-pre-wrap font-mono" dir="ltr">
                      {JSON.stringify(JSON.parse(logDetails.oldValues), null, 2)}
                    </pre>
                  </div>
                )}
                
                {logDetails.newValues && (
                  <div className="border-t border-white/5 pt-4">
                    <p className="text-emerald-400 mb-2 font-bold">القيم الجديدة (New Values)</p>
                    <pre className="bg-black/50 p-4 rounded-xl text-xs text-emerald-300 overflow-x-auto whitespace-pre-wrap font-mono" dir="ltr">
                      {JSON.stringify(JSON.parse(logDetails.newValues), null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedPage>
  );
}
