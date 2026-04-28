"use client";

import { ChangeEvent, useId, useState } from "react";
import { compressImage } from "@/lib/image-utils";
import { useToast } from "@/components/feedback/toast-provider";

interface ImageUploadFieldProps {
  label: string;
  value?: string | null;
  helper?: string;
  onChange: (value: string) => void;
}

export default function ImageUploadField({
  label,
  value,
  helper,
  onChange,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const [isCompressing, setIsCompressing] = useState(false);
  const toast = useToast();

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    event.preventDefault(); // Prevent any possible form submission
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setIsCompressing(true);
      // Compress the image down to a fast and small Base64 string
      const compressedDataUrl = await compressImage(file, 800, 0.7);
      onChange(compressedDataUrl);
      toast.success("تم اختيار الصورة", "تم معالجة الصورة وإضافتها مؤقتاً بنجاح.");
    } catch (error) {
      console.error("Failed to compress image", error);
      toast.error("فشل اختيار الصورة", "حدث خطأ أثناء معالجة الصورة.");
    } finally {
      setIsCompressing(false);
      // reset input value so the same file can be selected again
      event.target.value = "";
    }
  };

  return (
    <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="flex items-center gap-4">
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-[var(--border-color)] bg-[var(--surface-3)] text-sm font-black text-[var(--text-muted)]"
            style={
              value
                ? {
                    backgroundImage: `url("${value}")`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            {value ? "" : "بدون صورة"}
          </div>
          <div>
            <p className="font-black">{label}</p>
            <p className="mt-1 text-sm leading-6 text-[var(--text-muted)]">
              {helper ?? "يمكن رفع صورة تعريفية واحدة في هذه المرحلة مع معاينة مباشرة قبل الحفظ."}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap gap-3 md:justify-end">
          <label
            htmlFor={inputId}
            className={`cursor-pointer rounded-2xl border border-[var(--accent)]/35 px-4 py-3 text-sm font-black transition ${
              isCompressing 
                ? "bg-[var(--accent)]/30 text-[var(--text-primary)] opacity-70 pointer-events-none" 
                : "bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/15"
            }`}
          >
            {isCompressing ? "جاري المعالجة..." : "اختيار صورة"}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-3 text-sm font-black transition hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300"
          >
            إزالة الصورة
          </button>
        </div>
      </div>
    </div>
  );
}
