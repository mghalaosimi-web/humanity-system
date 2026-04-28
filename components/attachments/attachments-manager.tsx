"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import { addAuditEntry } from "@/lib/audit";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AttachmentEntityType, AttachmentFileKind } from "@/types/attachment";

type AttachmentTarget = {
  id: number;
  name: string;
  subtitle: string;
};

export default function AttachmentsManager({
  entityType,
  title,
  description,
  targets,
}: {
  entityType: AttachmentEntityType;
  title: string;
  description: string;
  targets: AttachmentTarget[];
}) {
  const toast = useToast();
  const { user } = useCurrentUser();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedId, setSelectedId] = useState<number>(targets[0]?.id ?? 0);
  const [attachmentTitle, setAttachmentTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const { records, isReady, addRecord, removeRecord } = useAttachmentsData(
    entityType,
    selectedId || undefined,
  );

  const selectedTarget = useMemo(
    () => targets.find((item) => item.id === selectedId) ?? targets[0],
    [selectedId, targets],
  );

  const uploadFile = async (file: File) => {
    if (!selectedTarget) {
      toast.error("لا يوجد سجل محدد", "اختر حالة أو سجينًا قبل رفع الملف.");
      return;
    }

    setIsUploading(true);
    try {
      const fileKind = inferFileKind(file);
      let contentUrl = "";
      
      // Compress if it is an image to prevent Vercel/Next.js request payload limits
      if (fileKind === "image") {
        const { compressImage } = await import("@/lib/image-utils");
        contentUrl = await compressImage(file, 1000, 0.7);
      } else {
        contentUrl = await readFileAsDataUrl(file);
      }

      const createdRecord = await addRecord({
        entityType,
        entityId: selectedTarget.id,
        title: attachmentTitle.trim() || file.name,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileKind,
        sizeBytes: file.size,
        contentUrl,
      });

      addAuditEntry({
        action: "إضافة",
        module: "المرفقات الطبية",
        entityId: createdRecord.id,
        entityName: selectedTarget.name,
        actor: user,
        details: `رفع ملف ${file.name} وربطه بسجل ${selectedTarget.name}.`,
      });

      toast.success("تم رفع الملف", `تم حفظ ${file.name} وربطه بالسجل المحدد.`);
      setAttachmentTitle("");
      if (fileRef.current) {
        fileRef.current.value = "";
      }
    } catch (error) {
      toast.error(
        "فشل رفع الملف",
        error instanceof Error ? error.message : "تعذر حفظ الملف الطبي.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    const accepted = window.confirm("هل تريد حذف هذا الملف الطبي؟");
    if (!accepted) {
      toast.info("تم إلغاء الحذف", "بقي الملف ضمن السجل.");
      return;
    }

    try {
      await removeRecord(id);
      addAuditEntry({
        action: "حذف",
        module: "المرفقات الطبية",
        entityId: id,
        entityName: selectedTarget?.name,
        actor: user,
        details: `حذف ملف طبي: ${name}.`,
      });
      toast.success("تم حذف الملف", `تم حذف ${name} بنجاح.`);
    } catch (error) {
      toast.error(
        "فشل حذف الملف",
        error instanceof Error ? error.message : "تعذر حذف الملف الطبي.",
      );
    }
  };

  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--accent)]">المرفقات الطبية</p>
          <h2 className="text-2xl font-black">{title}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--text-muted)]">
            {description}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-muted)]">
          يدعم صور المرضى، تقارير PDF، والمرفقات الطبية المحلية.
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-4">
          <Field label="السجل المستهدف">
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              className="field-control"
            >
              {targets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>

          {selectedTarget ? (
            <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <p className="text-sm font-bold">{selectedTarget.name}</p>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{selectedTarget.subtitle}</p>
            </div>
          ) : (
            <EmptyState
              title="لا يوجد سجل متاح"
              description="أضف حالة أو سجينًا أولًا حتى تتمكن من ربط الملفات به."
            />
          )}

          <Field label="عنوان الملف">
            <input
              value={attachmentTitle}
              onChange={(event) => setAttachmentTitle(event.target.value)}
              placeholder="مثال: تقرير أشعة - أبريل 2026"
              className="field-control"
            />
          </Field>

          <Field label="اختر ملفًا">
              <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              disabled={!selectedTarget || isUploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void uploadFile(file);
                }
              }}
              className="field-control file:ml-4 file:rounded-xl file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:font-bold file:text-slate-950"
            />
          </Field>

          {isUploading ? (
            <p className="text-sm font-bold text-amber-300">جارٍ رفع الملف ومعالجته...</p>
          ) : null}
        </div>

        <div>
          {!isReady ? <LoadingBlock label="جاري تحميل المرفقات الطبية..." /> : null}

          {isReady && records.length === 0 ? (
            <EmptyState
              title="لا توجد ملفات مرفوعة"
              description="ارفع صورة مريض أو تقرير PDF أو مرفق طبي ليظهر هنا."
            />
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {records.map((item) => (
              <article
                key={item.id}
                className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
              >
                {item.fileKind === "image" ? (
                  <div className="relative mb-4 h-44 overflow-hidden rounded-2xl border border-[var(--border-color)]">
                    <Image
                      src={item.contentUrl}
                      alt={item.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="mb-4 flex h-44 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] text-center">
                    <div>
                      <p className="text-3xl font-black text-[var(--accent-strong)]">
                        {item.fileKind === "pdf" ? "PDF" : "DOC"}
                      </p>
                      <p className="mt-2 text-sm text-[var(--text-muted)]">{item.fileName}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="font-black">{item.title}</p>
                  <p className="text-sm text-[var(--text-muted)]">{item.fileName}</p>
                  <div className="flex flex-wrap gap-2 text-xs font-bold text-[var(--text-muted)]">
                    <span className="rounded-full border border-[var(--border-color)] px-3 py-1">
                      {prettyFileKind(item.fileKind)}
                    </span>
                    <span className="rounded-full border border-[var(--border-color)] px-3 py-1">
                      {formatSize(item.sizeBytes)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={item.contentUrl}
                    download={item.fileName}
                    className="rounded-xl border border-sky-500/20 bg-sky-500/10 px-3 py-2 text-sm font-bold text-sky-300"
                  >
                    تنزيل
                  </a>
                  <a
                    href={item.contentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-sm font-bold"
                  >
                    معاينة
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id, item.fileName)}
                    className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-300"
                  >
                    حذف
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

function inferFileKind(file: File): AttachmentFileKind {
  if (file.type.startsWith("image/")) {
    return "image";
  }

  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return "pdf";
  }

  return "other";
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("تعذر قراءة الملف المحدد."));
    reader.readAsDataURL(file);
  });
}

function formatSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function prettyFileKind(kind: AttachmentFileKind) {
  switch (kind) {
    case "image":
      return "صورة";
    case "pdf":
      return "PDF";
    case "report":
      return "تقرير";
    default:
      return "ملف";
  }
}
