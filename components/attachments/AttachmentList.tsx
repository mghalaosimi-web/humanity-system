"use client";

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
  other: "أخرى"
};

export default function AttachmentList({ attachments, onDelete, onSetPrimary, canEdit = false }: AttachmentListProps) {
  
  if (!attachments || attachments.length === 0) {
    return <div className="p-8 text-center text-slate-500 bg-slate-900 rounded-2xl border border-white/5">لا توجد مرفقات حالياً.</div>;
  }

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {attachments.map(att => (
        <div key={att.id} className="relative rounded-2xl border border-white/10 bg-slate-900 p-4 hover:border-white/20 transition-all flex flex-col">
          {att.isPrimary && (
             <span className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-lg">
               أساسي
             </span>
          )}
          
          <div className="flex items-start gap-3 mb-4">
            <div className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center font-bold text-lg
              ${['jpg', 'jpeg', 'png', 'webp'].includes(att.fileType || '') ? 'bg-sky-500/20 text-sky-400' : 
                att.fileType === 'pdf' ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-700 text-slate-400'}`}
            >
              {att.fileType?.toUpperCase() || '?'}
            </div>
            
            <div className="flex-1 min-w-0">
              <h4 className="text-white font-bold text-sm truncate" title={att.originalName || att.fileName}>
                {att.originalName || att.fileName}
              </h4>
              <p className="text-xs text-slate-400 mt-1">{CATEGORY_LABELS[att.category || "other"] || "أخرى"}</p>
              <p className="text-[10px] text-slate-500 mt-1">{(att.sizeBytes / 1024 / 1024).toFixed(2)} MB • {new Date(att.createdAt).toLocaleDateString('ar-YE')}</p>
            </div>
          </div>

          <div className="mt-auto pt-4 border-t border-white/5 flex gap-2">
            <a 
              href={att.fileUrl || "#"} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex-1 text-center py-2 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-bold text-white transition-colors"
            >
              عرض / تحميل
            </a>
            
            {canEdit && (
              <>
                {!att.isPrimary && onSetPrimary && (
                  <button 
                    onClick={() => onSetPrimary(att.id)}
                    className="px-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-xl text-xs font-bold transition-colors"
                    title="تعيين كأساسي"
                  >
                    ★
                  </button>
                )}
                {onDelete && (
                  <button 
                    onClick={() => { if(window.confirm('هل أنت متأكد من الحذف؟')) onDelete(att.id) }}
                    className="px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold transition-colors"
                  >
                    حذف
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
