"use client";

import { useState, useEffect } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import AttachmentList from "@/components/attachments/AttachmentList";
import { useCurrentUser } from "@/providers/current-user-provider";

export default function GeneralAttachmentsPage() {
  const { user } = useCurrentUser();
  const [attachments, setAttachments] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [moduleFilter, setModuleFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const fetchAttachments = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: page.toString(), limit: "24" });
      if (moduleFilter) qs.append("module", moduleFilter);
      if (categoryFilter) qs.append("category", categoryFilter);

      const res = await fetch(`/api/attachments?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setAttachments(json.data);
        setMeta(json.meta);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttachments();
  }, [page, moduleFilter, categoryFilter]);

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchAttachments();
      } else {
        const data = await res.json();
        alert(data.error || "فشل الحذف");
      }
    } catch (e) {
      alert("خطأ في الاتصال");
    }
  };

  const handleSetPrimary = async (id: number) => {
    try {
      const res = await fetch(`/api/attachments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "primary" })
      });
      if (res.ok) {
        fetchAttachments();
      }
    } catch (e) {
      alert("خطأ في الاتصال");
    }
  };

  const isManager = user?.role === "مدير النظام";
  const isOwner = user?.role === "مالك النظام";
  const isAdmin = user?.role === "نائب المدير";
  const canEdit = isManager || isAdmin;

  if (!user) return null;

  return (
    <ProtectedPage section="attachments">
      <div className="mx-auto max-w-7xl py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-white">إدارة المرفقات والملفات</h1>
          <p className="mt-2 text-slate-400">تصفح وإدارة جميع المستندات والصور المرفوعة في النظام.</p>
        </div>

        <div className="flex flex-wrap gap-4 mb-6">
          <select 
            value={moduleFilter} 
            onChange={e => { setModuleFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500"
          >
            <option value="">كل الوحدات</option>
            <option value="patients">المرضى</option>
            <option value="cases">الحالات</option>
            <option value="finance">المالية</option>
            <option value="pharmacy">الصيدلية</option>
            <option value="reports">التقارير</option>
            <option value="other">أخرى</option>
          </select>

          <select 
            value={categoryFilter} 
            onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500"
          >
            <option value="">كل الأنواع</option>
            <option value="patient_photo">صور شخصية</option>
            <option value="medical_report">تقارير طبية</option>
            <option value="prescription">وصفات</option>
            <option value="xray">أشعة</option>
            <option value="invoice">فواتير</option>
            <option value="transfer_document">مستندات تحويل</option>
            <option value="approval_document">مستندات اعتماد</option>
            <option value="identity">هوية</option>
          </select>
        </div>

        {loading ? (
          <div className="py-20 text-center text-sky-400 animate-pulse">جارٍ تحميل المرفقات...</div>
        ) : (
          <>
            <AttachmentList 
              attachments={attachments} 
              onDelete={canEdit ? handleDelete : undefined}
              onSetPrimary={canEdit ? handleSetPrimary : undefined}
              canEdit={canEdit}
            />

            {meta && meta.totalPages > 1 && (
              <div className="flex items-center justify-between p-4 mt-6 border border-white/10 rounded-2xl bg-slate-900/50">
                <button 
                  disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}
                  className="px-4 py-2 text-sm text-slate-300 disabled:opacity-50 hover:text-white"
                >
                  السابق
                </button>
                <span className="text-sm text-slate-500 font-bold bg-white/5 px-4 py-2 rounded-xl">صفحة {page} من {meta.totalPages}</span>
                <button 
                  disabled={page === meta.totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="px-4 py-2 text-sm text-slate-300 disabled:opacity-50 hover:text-white"
                >
                  التالي
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </ProtectedPage>
  );
}
