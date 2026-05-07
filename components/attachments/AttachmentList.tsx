"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";

interface Attachment {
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
}

interface AttachmentListProps {
  attachments: Attachment[];
  onDelete?: (id: number) => void;
  onSetPrimary?: (id: number) => void;
  canEdit?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  patient_photo: "صورة شخصية",
  medical_report: "تقرير طبي",
  prescription: "وصفة طبية",
  xray: "أشعة",
  invoice: "فاتورة",
  transfer_document: "مستند تحويل",
  approval_document: "مستند اعتماد",
  identity: "هوية",
  other: "أخرى",
};

export default function AttachmentList({
  attachments,
  onDelete,
  onSetPrimary,
  canEdit = false,
}: AttachmentListProps) {
  const [pendingDelete, setPendingDelete] = useState<Attachment | null>(null);

  if (!attachments || attachments.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-8 text-center text-[var(--muted)]">
        لا توجد مرفقات حالية.
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {attachments.map((att) => (
          <div
            key={att.id}
            className="relative flex flex-col rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 transition hover:border-[var(--accent)]/20"
          >
            {att.isPrimary ? (
              <span className="absolute -top-2 -right-2 rounded-full bg-emerald-500 px-2 py-1 text-[10px] font-black text-white">
                أساسي
              </span>
            ) : null}

            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-1)] font-black text-[var(--accent)]">
                {(att.fileType || "?").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-sm font-black" title={att.originalName || att.fileName}>
                  {att.originalName || att.fileName}
                </h4>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {CATEGORY_LABELS[att.category || "other"] || "أخرى"}
                </p>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  {(att.sizeBytes / 1024 / 1024).toFixed(2)} MB •{" "}
                  {new Date(att.createdAt).toLocaleDateString("ar-YE")}
                </p>
              </div>
            </div>

            <div className="mt-auto flex gap-2 border-t border-[var(--border-color)] pt-4">
              {att.fileUrl ? (
                <a
                  href={att.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-xl border border-[var(--border-color)] px-3 py-2 text-center text-xs font-black transition hover:border-[var(--accent)]/30"
                >
                  عرض / تحميل
                </a>
              ) : null}

              {canEdit && !att.isPrimary && onSetPrimary ? (
                <button
                  type="button"
                  onClick={() => onSetPrimary(att.id)}
                  className="rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/10"
                  title="تعيين كأساسي"
                >
                  أساسي
                </button>
              ) : null}

              {canEdit && onDelete ? (
                <button
                  type="button"
                  onClick={() => setPendingDelete(att)}
                  className="rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-black text-rose-300 transition hover:bg-rose-500/10"
                >
                  حذف
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="حذف المرفق"
        description={`هل تريد حذف ${pendingDelete?.originalName || pendingDelete?.fileName || "هذا المرفق"}؟`}
        confirmLabel="حذف"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete && onDelete) {
            onDelete(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </>
  );
}
