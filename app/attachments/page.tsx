"use client";

import { useEffect, useState } from "react";
import AttachmentList from "@/components/attachments/AttachmentList";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

type AttachmentRecord = {
  id: number;
  fileName: string;
  originalName: string | null;
  fileUrl: string | null;
  fileType: string | null;
  sizeBytes: number;
  category: string | null;
  isPrimary: boolean;
  uploadedByName: string | null;
  createdAt: string;
};

type AttachmentsPayload = {
  data?: AttachmentRecord[];
  meta?: { totalPages: number };
  error?: string;
};

export default function GeneralAttachmentsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [meta, setMeta] = useState<{ totalPages: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const canEdit = !!user && canUserPerform(user, "attachments", "update");

  const fetchAttachments = async () => {
    setLoading(true);
    setError("");

    try {
      const qs = new URLSearchParams({ page: page.toString(), limit: "24" });
      if (moduleFilter) qs.append("module", moduleFilter);
      if (categoryFilter) qs.append("category", categoryFilter);

      const res = await fetch(`/api/attachments?${qs.toString()}`);
      const json = (await res.json()) as AttachmentsPayload;
      if (!res.ok) {
        throw new Error(json.error || "تعذر تحميل المرفقات.");
      }

      setAttachments(json.data ?? []);
      setMeta(json.meta ?? null);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "تعذر تحميل المرفقات.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAttachments();
  }, [page, moduleFilter, categoryFilter]);

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "فشل حذف المرفق.");
      }

      toast.success("تم حذف المرفق", "تم تحديث القائمة بنجاح.");
      await fetchAttachments();
    } catch (deleteError) {
      toast.error(
        "فشل حذف المرفق",
        deleteError instanceof Error ? deleteError.message : "تعذر حذف المرفق.",
      );
    }
  };

  const handleSetPrimary = async (id: number) => {
    try {
      const res = await fetch(`/api/attachments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "primary" }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "تعذر تعيين الملف الأساسي.");
      }

      toast.success("تم تحديث الملف الأساسي");
      await fetchAttachments();
    } catch (updateError) {
      toast.error(
        "فشل التحديث",
        updateError instanceof Error ? updateError.message : "تعذر تحديث المرفق.",
      );
    }
  };

  return (
    <ProtectedPage section="attachments">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">المرفقات</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">إدارة المرفقات والملفات</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            تصفح المرفقات المرفوعة في النظام، مع فلترة حسب الوحدة والتصنيف وإجراءات
            واضحة بدل رسائل المتصفح البدائية.
          </p>
        </section>

        <section className="glass-panel p-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <select
              value={moduleFilter}
              onChange={(event) => {
                setModuleFilter(event.target.value);
                setPage(1);
              }}
              className={fieldClass}
            >
              <option value="">كل الوحدات</option>
              <option value="patients">المرضى</option>
              <option value="cases">الحالات</option>
              <option value="prisoners">السجناء</option>
              <option value="finance">المالية</option>
              <option value="pharmacy">الصيدلية</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
              className={fieldClass}
            >
              <option value="">كل الأنواع</option>
              <option value="patient_photo">صورة شخصية</option>
              <option value="medical_report">تقرير طبي</option>
              <option value="prescription">وصفة طبية</option>
              <option value="xray">أشعة</option>
              <option value="invoice">فاتورة</option>
              <option value="transfer_document">مستند تحويل</option>
              <option value="approval_document">مستند اعتماد</option>
              <option value="identity">هوية</option>
            </select>
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل المرفقات..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6 space-y-6">
              {attachments.length === 0 ? (
                <EmptyState
                  title="لا توجد مرفقات مطابقة"
                  description="جرّب تغيير الفلاتر أو ارفع ملفات جديدة من الوحدات المختلفة."
                />
              ) : (
                <AttachmentList
                  attachments={attachments}
                  onDelete={canEdit ? handleDelete : undefined}
                  onSetPrimary={canEdit ? handleSetPrimary : undefined}
                  canEdit={canEdit}
                />
              )}

              {meta && meta.totalPages > 1 ? (
                <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 sm:flex-row">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((current) => current - 1)}
                    className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black disabled:opacity-50"
                  >
                    السابق
                  </button>
                  <span className="text-sm font-black text-[var(--muted)]">
                    صفحة {page} من {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page === meta.totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black disabled:opacity-50"
                  >
                    التالي
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
