"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import { downloadExcelWorkbook } from "@/lib/export";
import { PATIENT_IMPORT_FIELDS, suggestPatientImportMapping } from "@/lib/patient-import-config";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type {
  ImportSourceRow,
  PatientImportCommitResponse,
  PatientImportMapping,
  PatientImportPreviewResponse,
} from "@/types/import";

type ImportTargetCard = {
  id: "patients" | "cases" | "prisoners";
  title: string;
  description: string;
  available: boolean;
};

const targetCards: ImportTargetCard[] = [
  {
    id: "patients",
    title: "المرضى",
    description: "استيراد سجلات المرضى القديمة من Excel مع التحقق والمعاينة قبل الحفظ.",
    available: true,
  },
  {
    id: "cases",
    title: "الحالات",
    description: "جاهز لاحقًا بعد تثبيت طبقة الربط الآمنة بين المريض والحالة.",
    available: false,
  },
  {
    id: "prisoners",
    title: "السجناء",
    description: "سيتم دعمه في سبرنت لاحق بعد مراجعة مسارات الاستيراد الخاصة به.",
    available: false,
  },
];

export default function ImportSettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [selectedTarget, setSelectedTarget] = useState<"patients">("patients");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ImportSourceRow[]>([]);
  const [mapping, setMapping] = useState<PatientImportMapping>({});
  const [parsing, setParsing] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [commitLoading, setCommitLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PatientImportPreviewResponse | null>(null);
  const [result, setResult] = useState<PatientImportCommitResponse | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const canPreview =
    !!user &&
    canUserPerform(user, "settings", "read") &&
    canUserPerform(user, "patients", "read");
  const canCommit =
    !!user &&
    canUserPerform(user, "settings", "update") &&
    canUserPerform(user, "patients", "create");

  const rejectedRows = useMemo(
    () => preview?.rows.filter((row) => row.status !== "valid") ?? [],
    [preview],
  );

  const handleUploadExcel = async (file: File) => {
    setParsing(true);
    setError("");
    setPreview(null);
    setResult(null);

    try {
      const XLSX = await import("xlsx");
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];

      if (!firstSheetName) {
        throw new Error("ملف Excel لا يحتوي على أي ورقة عمل.");
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const headerMatrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(worksheet, {
        header: 1,
        defval: "",
        blankrows: false,
      });

      const normalizedHeaders = (headerMatrix[0] ?? [])
        .map((value) => String(value ?? "").trim())
        .filter(Boolean);

      if (normalizedHeaders.length === 0) {
        throw new Error("تعذر العثور على أعمدة واضحة في الصف الأول.");
      }

      const parsedRows = XLSX.utils
        .sheet_to_json<Record<string, unknown>>(worksheet, {
          defval: "",
          raw: false,
          blankrows: false,
        })
        .map((row) => normalizeSourceRow(row, normalizedHeaders))
        .filter((row) => Object.values(row).some((value) => value.trim().length > 0));

      if (parsedRows.length === 0) {
        throw new Error("لا توجد صفوف بيانات قابلة للمعالجة داخل الملف.");
      }

      setFileName(file.name);
      setHeaders(normalizedHeaders);
      setRows(parsedRows);
      setMapping(suggestPatientImportMapping(normalizedHeaders));
      toast.success("تمت قراءة الملف", `تم تحميل ${parsedRows.length} صفًا من الملف.`);
    } catch (parseError) {
      const message = parseError instanceof Error ? parseError.message : "تعذر قراءة ملف Excel.";
      setError(message);
      toast.error("فشل قراءة الملف", message);
      setFileName("");
      setHeaders([]);
      setRows([]);
      setMapping({});
    } finally {
      setParsing(false);
    }
  };

  const handlePreview = async () => {
    if (!canPreview) {
      setError("لا تملك صلاحية معاينة بيانات الاستيراد.");
      return;
    }

    setPreviewLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/import/patients/preview", {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json; charset=utf-8",
        },
        body: JSON.stringify({ rows, mapping }),
      });

      const payload = (await response.json().catch(() => ({}))) as PatientImportPreviewResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "تعذر إنشاء المعاينة.");
      }

      setPreview(payload);
    } catch (previewError) {
      const message = previewError instanceof Error ? previewError.message : "تعذر إنشاء المعاينة.";
      setError(message);
      toast.error("فشل المعاينة", message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) {
      setError("أنشئ المعاينة أولًا قبل اعتماد الاستيراد.");
      return;
    }

    if (!skipDuplicates) {
      setError("يجب تفعيل خيار تخطي الصفوف المكررة المحتملة للحفاظ على سلامة البيانات.");
      return;
    }

    setCommitLoading(true);
    setError("");

    try {
      const response = await fetch("/api/import/patients/commit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json; charset=utf-8",
        },
        body: JSON.stringify({ rows, mapping, skipDuplicates }),
      });

      const payload = (await response.json().catch(() => ({}))) as PatientImportCommitResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "تعذر اعتماد الاستيراد.");
      }

      setResult(payload);
      toast.success("اكتمل الاستيراد", `تم استيراد ${payload.importedRows} سجلًا بنجاح.`);
    } catch (commitError) {
      const message = commitError instanceof Error ? commitError.message : "تعذر اعتماد الاستيراد.";
      setError(message);
      toast.error("فشل اعتماد الاستيراد", message);
    } finally {
      setCommitLoading(false);
    }
  };

  const handleExportRejected = async () => {
    if (rejectedRows.length === 0) {
      return;
    }

    await downloadExcelWorkbook("patient-import-rejected-rows.xlsx", [
      {
        name: "rejected_rows",
        rows: rejectedRows.map((row) => ({
          "رقم الصف": row.rowNumber,
          "الحالة": translateStatus(row.status),
          "الأخطاء": row.errors.join(" | "),
          "التكرارات": row.duplicates.map((item) => item.message).join(" | "),
          ...row.source,
        })),
      },
    ]);
  };

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3 overflow-x-hidden">
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">Import</p>
          <h1 className="mt-1 text-lg font-black">استيراد البيانات القديمة</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            طبقة آمنة لرفع ملفات Excel القديمة، مراجعة الأعمدة والصفوف، اكتشاف التكرارات، ثم اعتماد السجلات الصالحة فقط دون تعديل أي بيانات موجودة.
          </p>
        </section>

        {error ? (
          <div className="rounded-[1.35rem] border border-rose-500/20 bg-rose-500/10 p-3 text-sm font-bold text-rose-300">
            {error}
          </div>
        ) : null}

        <StepSection number="1" title="اختيار نوع الاستيراد" description="المرحلة الأولى تدعم المرضى فقط بشكل مستقر وآمن.">
          <div className="grid gap-3 md:grid-cols-3">
            {targetCards.map((target) => (
              <button
                key={target.id}
                type="button"
                disabled={!target.available}
                onClick={() => {
                  if (target.available) {
                    setSelectedTarget("patients");
                  }
                }}
                className={`rounded-[1.35rem] border p-4 text-right transition ${
                  target.available && selectedTarget === target.id
                    ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-[0_0_24px_var(--accent-ring)]"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                } ${target.available ? "active:scale-[0.99]" : "cursor-not-allowed opacity-60"}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-white">{target.title}</h3>
                    <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">{target.description}</p>
                  </div>
                  <StatusPill active={target.available} label={target.available ? "متاح الآن" : "قريبًا"} />
                </div>
              </button>
            ))}
          </div>
        </StepSection>

        <StepSection number="2" title="رفع ملف Excel" description="يتم تحليل الملف محليًا أولًا ثم إرسال صفوف المعاينة للخادم للتحقق فقط.">
          <div className="grid gap-3 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <label className="text-sm font-black text-white">ملف Excel</label>
              <input
                type="file"
                accept=".xlsx,.xls"
                disabled={parsing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleUploadExcel(file);
                  }
                }}
                className="field-control mt-3 file:ml-4 file:rounded-xl file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:font-bold file:text-slate-950"
              />
              {parsing ? <LoadingBlock label="جارٍ قراءة ملف Excel..." /> : null}
              {fileName ? (
                <div className="mt-3 rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-3 text-sm text-[var(--text-muted)]">
                  <p>الملف الحالي: <span className="font-black text-white">{fileName}</span></p>
                  <p className="mt-1">عدد الأعمدة: {headers.length} • عدد الصفوف: {rows.length}</p>
                </div>
              ) : null}
            </div>

            <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <h3 className="text-sm font-black text-white">ملفات PDF والصور والملفات اليدوية</h3>
              <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
                هذا السبرنت لا يتضمن OCR أو استخراج نصوص من الصور. إذا كانت لديك ملفات PDF أو صور أو نماذج مكتوبة يدويًا، ارفعها كمرفقات بعد إنشاء الملف أو ربطها من خلال نظام المرفقات الحالي.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href="/attachments"
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-xs font-black text-[var(--accent)]"
                >
                  فتح المرفقات
                </Link>
                <Link
                  href="/patients"
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-xs font-black"
                >
                  فتح المرضى
                </Link>
              </div>
            </div>
          </div>
        </StepSection>

        <StepSection number="3" title="ربط الأعمدة" description="اختر العمود المناسب لكل حقل من حقول المرضى المدعومة حاليًا.">
          {headers.length === 0 ? (
            <EmptyState title="لا توجد أعمدة بعد" description="ارفع ملف Excel أولًا حتى تظهر خيارات الربط." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {PATIENT_IMPORT_FIELDS.map((field) => (
                <div key={field.key} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-white">
                        {field.label} {field.required ? <span className="text-amber-300">*</span> : null}
                      </h3>
                      <p className="mt-1 text-xs leading-6 text-[var(--text-muted)]">{field.description}</p>
                    </div>
                  </div>
                  <select
                    value={mapping[field.key] ?? ""}
                    onChange={(event) =>
                      setMapping((current) => ({
                        ...current,
                        [field.key]: event.target.value || undefined,
                      }))
                    }
                    className="field-control mt-3"
                  >
                    <option value="">بدون ربط</option>
                    {headers.map((header) => (
                      <option key={`${field.key}-${header}`} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </StepSection>

        <StepSection number="4" title="معاينة البيانات" description="المعاينة لا تحفظ شيئًا، لكنها تتحقق من الحقول المطلوبة وتبحث عن التكرارات المحتملة.">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handlePreview()}
              disabled={rows.length === 0 || previewLoading || !canPreview}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {previewLoading ? "جارٍ إنشاء المعاينة..." : "إنشاء المعاينة"}
            </button>
            <button
              type="button"
              onClick={() => setMapping(suggestPatientImportMapping(headers))}
              disabled={headers.length === 0}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-black disabled:opacity-50"
            >
              تعبئة الربط التلقائي
            </button>
          </div>

          {preview ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                <SummaryCard label="إجمالي الصفوف" value={String(preview.summary.totalRows)} />
                <SummaryCard label="صالحة" value={String(preview.summary.validRows)} accent="cyan" />
                <SummaryCard label="مكررة" value={String(preview.summary.duplicateRows)} accent="gold" />
                <SummaryCard label="غير صالحة" value={String(preview.summary.invalidRows)} accent="rose" />
              </div>

              <div className="hidden overflow-x-auto rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] lg:block">
                <table className="min-w-[920px] w-full text-right text-sm">
                  <thead className="bg-[var(--surface-1)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3">الصف</th>
                      <th className="px-4 py-3">الاسم</th>
                      <th className="px-4 py-3">الهاتف</th>
                      <th className="px-4 py-3">المدينة</th>
                      <th className="px-4 py-3">الحالة</th>
                      <th className="px-4 py-3">الملاحظات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row) => (
                      <tr key={row.rowNumber} className="border-t border-[var(--border-color)] align-top">
                        <td className="px-4 py-3 font-black text-white">{row.rowNumber}</td>
                        <td className="px-4 py-3">{row.mapped.fullName || "-"}</td>
                        <td className="px-4 py-3">{row.mapped.phone || "-"}</td>
                        <td className="px-4 py-3">{row.mapped.city || "-"}</td>
                        <td className="px-4 py-3">
                          <StatusPill label={translateStatus(row.status)} tone={row.status} />
                        </td>
                        <td className="px-4 py-3 text-xs leading-6 text-[var(--text-muted)]">
                          {row.errors.join(" | ") || row.duplicates.map((item) => item.message).join(" | ") || "جاهز"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-2 lg:hidden">
                {preview.rows.map((row) => (
                  <MobileListCard
                    key={row.rowNumber}
                    title={row.mapped.fullName || `صف ${row.rowNumber}`}
                    subtitle={row.mapped.phone || row.mapped.city || "بدون هاتف"}
                    meta={`الصف ${row.rowNumber}`}
                    statusBadge={<StatusPill label={translateStatus(row.status)} tone={row.status} />}
                    details={
                      <div className="space-y-2 text-xs text-[var(--text-muted)]">
                        <p>المدينة: {row.mapped.city || "-"}</p>
                        <p>العمر: {row.mapped.age ?? "-"}</p>
                        {row.errors.length > 0 ? <p className="text-rose-300">{row.errors.join(" | ")}</p> : null}
                        {row.duplicates.length > 0 ? (
                          <p className="text-amber-300">{row.duplicates.map((item) => item.message).join(" | ")}</p>
                        ) : null}
                      </div>
                    }
                  />
                ))}
              </div>
            </div>
          ) : null}
        </StepSection>

        <StepSection number="5" title="التكرارات والأخطاء" description="لن يتم دمج أي سجل تلقائيًا، وكل صف مكرر محتمل سيظهر هنا كتحذير فقط.">
          {!preview ? (
            <EmptyState title="لا توجد معاينة بعد" description="أنشئ المعاينة لعرض التكرارات والأخطاء المحتملة." />
          ) : preview.summary.duplicateRows === 0 && preview.summary.invalidRows === 0 ? (
            <EmptyState title="لا توجد تكرارات أو أخطاء" description="جميع الصفوف الحالية جاهزة للاستيراد الآمن." />
          ) : (
            <div className="space-y-3">
              {preview.rows
                .filter((row) => row.status !== "valid")
                .map((row) => (
                  <div key={`issues-${row.rowNumber}`} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-black text-white">الصف {row.rowNumber}</h3>
                      <StatusPill label={translateStatus(row.status)} tone={row.status} />
                    </div>
                    {row.errors.length > 0 ? (
                      <p className="mt-3 text-xs leading-6 text-rose-300">{row.errors.join(" | ")}</p>
                    ) : null}
                    {row.duplicates.length > 0 ? (
                      <p className="mt-3 text-xs leading-6 text-amber-300">
                        {row.duplicates.map((item) => item.message).join(" | ")}
                      </p>
                    ) : null}
                  </div>
                ))}
            </div>
          )}
        </StepSection>

        <StepSection number="6" title="اعتماد الاستيراد" description="لن يتم حفظ إلا الصفوف الصالحة فقط، مع تخطي أي صف مكرر محتمل أو غير مكتمل.">
          <div className="space-y-3">
            <label className="flex items-center gap-3 rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(event) => setSkipDuplicates(event.target.checked)}
                className="h-4 w-4"
              />
              تخطي الصفوف المكررة المحتملة وعدم استيرادها
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCommit()}
                disabled={!preview || preview.summary.validRows === 0 || commitLoading || !canCommit || !skipDuplicates}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {commitLoading ? "جارٍ اعتماد الاستيراد..." : "اعتماد الاستيراد"}
              </button>
              <button
                type="button"
                onClick={() => void handleExportRejected()}
                disabled={rejectedRows.length === 0}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-black disabled:opacity-50"
              >
                تصدير الصفوف المرفوضة
              </button>
            </div>
          </div>
        </StepSection>

        <StepSection number="7" title="نتيجة الاستيراد" description="ملخص العملية الحالية فقط دون أي حذف أو دمج أو تعديل على السجلات الموجودة مسبقًا.">
          {!result ? (
            <EmptyState title="لا توجد نتيجة بعد" description="بعد اعتماد الاستيراد سيظهر هنا ملخص الصفوف التي تم حفظها أو تخطيها." />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 xl:grid-cols-5">
                <SummaryCard label="إجمالي الصفوف" value={String(result.totalRows)} />
                <SummaryCard label="تم استيرادها" value={String(result.importedRows)} accent="cyan" />
                <SummaryCard label="تم تخطيها" value={String(result.skippedRows)} accent="gold" />
                <SummaryCard label="فشلت" value={String(result.failedRows)} accent="rose" />
                <SummaryCard label="مكررة" value={String(result.duplicateRows)} accent="gold" />
              </div>

              {result.errors.length > 0 ? (
                <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                  <h3 className="text-sm font-black text-white">الأخطاء المسجلة</h3>
                  <div className="mt-3 space-y-2">
                    {result.errors.map((item) => (
                      <p key={`${item.rowNumber}-${item.message}`} className="text-xs leading-6 text-rose-300">
                        الصف {item.rowNumber}: {item.message}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </StepSection>
      </div>
    </ProtectedPage>
  );
}

function normalizeSourceRow(row: Record<string, unknown>, headers: string[]) {
  const normalized: ImportSourceRow = {};

  headers.forEach((header) => {
    normalized[header] = normalizeCellValue(row[header]);
  });

  return normalized;
}

function normalizeCellValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value).trim();
}

function translateStatus(status: "valid" | "duplicate" | "invalid") {
  if (status === "valid") return "صالح";
  if (status === "duplicate") return "مكرر محتمل";
  return "غير صالح";
}

function StepSection({
  number,
  title,
  description,
  children,
}: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="glass-panel space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 text-sm font-black text-[var(--accent)]">
          {number}
        </div>
        <div>
          <h2 className="text-base font-black text-white">{title}</h2>
          <p className="mt-1 text-xs leading-6 text-[var(--text-muted)]">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function SummaryCard({
  label,
  value,
  accent = "default",
}: {
  label: string;
  value: string;
  accent?: "default" | "cyan" | "gold" | "rose";
}) {
  const accentClass =
    accent === "cyan"
      ? "text-cyan-300"
      : accent === "gold"
        ? "text-amber-300"
        : accent === "rose"
          ? "text-rose-300"
          : "text-white";

  return (
    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className={`mt-1 text-base font-black ${accentClass}`}>{value}</p>
    </div>
  );
}

function StatusPill({
  label,
  tone,
  active,
}: {
  label: string;
  tone?: "valid" | "duplicate" | "invalid";
  active?: boolean;
}) {
  const toneClass =
    tone === "valid" || active
      ? "border-cyan-500/20 bg-cyan-500/10 text-cyan-300"
      : tone === "duplicate"
        ? "border-amber-500/20 bg-amber-500/10 text-amber-300"
        : tone === "invalid"
          ? "border-rose-500/20 bg-rose-500/10 text-rose-300"
          : "border-[var(--border-color)] bg-[var(--surface-1)] text-[var(--text-muted)]";

  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${toneClass}`}>{label}</span>;
}
