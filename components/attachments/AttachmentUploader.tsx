"use client";

import { useState, useRef } from "react";

interface AttachmentUploaderProps {
  module: string;
  entityId: string;
  entityName?: string;
  category?: string;
  onUploadSuccess?: (attachment: any) => void;
  acceptedTypes?: string;
  maxSizeMB?: number;
}

export default function AttachmentUploader({ 
  module, 
  entityId, 
  entityName = "", 
  category = "other",
  onUploadSuccess,
  acceptedTypes = ".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx",
  maxSizeMB = 10
}: AttachmentUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > maxSizeMB * 1024 * 1024) {
        setError(`حجم الملف يجب ألا يتجاوز ${maxSizeMB}MB`);
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("module", module);
    formData.append("entityId", entityId);
    formData.append("entityName", entityName);
    formData.append("category", category);
    formData.append("notes", notes);
    formData.append("isPrimary", isPrimary.toString());

    try {
      const res = await fetch("/api/attachments/upload", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const json = await res.json();
        setFile(null);
        setNotes("");
        setIsPrimary(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        if (onUploadSuccess) onUploadSuccess(json.data);
      } else {
        const data = await res.json();
        setError(data.error || "فشل الرفع");
      }
    } catch (err) {
      setError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900 p-6 space-y-4">
      <h3 className="text-lg font-bold text-white">رفع مرفق جديد</h3>
      
      {error && <div className="text-rose-400 text-sm font-bold bg-rose-500/10 p-3 rounded-xl">{error}</div>}
      
      <div className="space-y-3">
        <label className="block border-2 border-dashed border-slate-700 p-6 rounded-2xl text-center cursor-pointer hover:border-sky-500 transition-colors bg-slate-800/50">
          <input 
            ref={fileInputRef}
            type="file" 
            className="hidden" 
            accept={acceptedTypes}
            onChange={handleFileChange}
          />
          {file ? (
            <div className="text-sky-400 font-bold flex flex-col items-center">
              <span>{file.name}</span>
              <span className="text-xs text-slate-500 mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
            </div>
          ) : (
            <div className="text-slate-400 text-sm">
              <span className="text-sky-400 font-bold">اضغط لاختيار ملف</span> أو اسحب الملف إلى هنا
              <p className="text-xs mt-2 text-slate-500">الأنواع المدعومة: {acceptedTypes}</p>
            </div>
          )}
        </label>

        {file && (
          <div className="space-y-3 animate-fade-in">
            <input 
              type="text" 
              placeholder="ملاحظات حول المرفق (اختياري)..." 
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-sky-500"
            />
            
            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input 
                type="checkbox" 
                checked={isPrimary}
                onChange={e => setIsPrimary(e.target.checked)}
                className="rounded border-white/20 bg-slate-800 text-sky-500 focus:ring-sky-500 w-5 h-5"
              />
              تعيين كصورة/مرفق أساسي
            </label>

            <button 
              onClick={handleUpload}
              disabled={uploading}
              className="w-full bg-sky-500 hover:bg-sky-400 text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-50"
            >
              {uploading ? "جارٍ الرفع..." : "رفع المرفق"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
