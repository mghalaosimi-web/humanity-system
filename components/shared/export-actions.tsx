"use client";

type ExportActionsProps = {
  onExportPdf?: () => void | Promise<void>;
  onExportExcel?: () => void | Promise<void>;
  pdfLabel?: string;
  excelLabel?: string;
  className?: string;
};

export default function ExportActions({
  onExportPdf,
  onExportExcel,
  pdfLabel = "تصدير PDF",
  excelLabel = "تصدير Excel",
  className = "",
}: ExportActionsProps) {
  if (!onExportPdf && !onExportExcel) return null;

  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {onExportPdf && (
        <button
          type="button"
          onClick={() => void onExportPdf()}
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-200 transition hover:bg-rose-500/20"
        >
          PDF {pdfLabel}
        </button>
      )}
      {onExportExcel && (
        <button
          type="button"
          onClick={() => void onExportExcel()}
          className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-black text-emerald-200 transition hover:bg-emerald-500/20"
        >
          Excel {excelLabel}
        </button>
      )}
    </div>
  );
}
