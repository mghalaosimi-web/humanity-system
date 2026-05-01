"use client";

import { useRef, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import { ATTACHMENT_TYPES } from "@/lib/prisoners";
import type { PrisonerAttachmentRecord } from "@/types/prisoner";

interface Props {
  attachments: PrisonerAttachmentRecord[];
  onAddAttachment: (p: Record<string, unknown>) => Promise<unknown>;
}

export default function PrisonerAttachmentsTab({ attachments, onAddAttachment }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState("مستند");
  const [isUploading, setIsUploading] = useState(false);
  const fc = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]/60";

  const handleFile = async (file: File) => {
    setIsUploading(true);
    try {
      const fileUrl = await readFileAsDataUrl(file);
      await onAddAttachment({
        fileUrl,
        type,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
      });
      if (fileRef.current) fileRef.current.value = "";
    } finally { setIsUploading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black">المرفقات</h3>
        <span className="text-sm text-[var(--text-muted)]">{attachments.length} مرفق</span>
      </div>

      {/* Upload form */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-bold">نوع المرفق</label>
            <select value={type} onChange={e => setType(e.target.value)} className={fc}>
              {ATTACHMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold">اختر ملفًا</label>
            <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.pdf" disabled={isUploading}
              onChange={e => { const f = e.target.files?.[0]; if (f) void handleFile(f); }}
              className={fc + " file:ml-3 file:rounded-lg file:border-0 file:bg-[var(--accent)] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-slate-950"} />
          </div>
        </div>
        {isUploading ? <p className="text-sm font-bold text-amber-300">جارٍ رفع الملف...</p> : null}
      </div>

      {/* List */}
      {attachments.length === 0 ? (
        <EmptyState title="لا توجد مرفقات" description="ارفع مستند أو إيصال أو حكم ليظهر هنا." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {attachments.map(a => (
            <article key={a.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              {a.mimeType.startsWith("image/") ? (
                <div className="relative mb-3 h-36 overflow-hidden rounded-xl border border-[var(--border-color)]" style={{ backgroundImage: `url("${a.fileUrl}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
              ) : (
                <div className="mb-3 flex h-36 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)]">
                  <div className="text-center">
                    <p className="text-3xl font-black text-[var(--accent-strong)]">PDF</p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{a.fileName}</p>
                  </div>
                </div>
              )}
              <p className="font-black text-sm">{a.fileName}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full border border-[var(--border-color)] px-3 py-1 font-bold text-[var(--text-muted)]">{a.type}</span>
                <span className="rounded-full border border-[var(--border-color)] px-3 py-1 font-bold text-[var(--text-muted)]">{fmtSize(a.sizeBytes)}</span>
              </div>
              <div className="mt-3 flex gap-2">
                <a href={a.fileUrl} download={a.fileName} className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-300">تنزيل</a>
                <a href={a.fileUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-bold">معاينة</a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ""));
    r.onerror = () => reject(new Error("تعذر قراءة الملف."));
    r.readAsDataURL(file);
  });
}

function fmtSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}
