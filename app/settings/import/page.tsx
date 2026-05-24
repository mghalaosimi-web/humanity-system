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
import { MEDICINE_IMPORT_FIELDS, suggestMedicineImportMapping } from "@/lib/medicine-import";
import { PRISONER_IMPORT_FIELDS, suggestPrisonerImportMapping } from "@/lib/prisoner-import";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { ImportSourceRow } from "@/types/import";

type ImportTarget = "patients" | "medicines" | "prisoners";

type ImportTargetCard = {
  id: ImportTarget;
  title: string;
  description: string;
  available: boolean;
};

const targetCards: ImportTargetCard[] = [
  {
    id: "patients",
    title: "المرضى (Patients)",
    description: "استيراد سجلات المرضى القديمة من Excel مع التحقق والمعاينة والتحقق الجاف الآمن قبل الحفظ.",
    available: true,
  },
  {
    id: "medicines",
    title: "الأدوية (Pharmacy)",
    description: "استيراد الأصناف الطبية وقوائم الأدوية إلى مستودع الصيدلية مع كشف التكرارات.",
    available: true,
  },
  {
    id: "prisoners",
    title: "نزلاء السجون (Prisoners)",
    description: "استيراد سجلات النزلاء ومتابعاتهم الطبية والجهات المختصة التابعة لهم مباشرة.",
    available: true,
  },
];

export default function ImportSettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [step, setStep] = useState<number>(1);
  const [selectedTarget, setSelectedTarget] = useState<ImportTarget>("patients");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ImportSourceRow[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parsing, setParsing] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [commitLoading, setCommitLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<any | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [progress, setProgress] = useState(0);

  // Dynamic sorting and filtering states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "valid" | "duplicate" | "invalid">("all");
  const [sortField, setSortField] = useState<string>("rowNumber");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Get configuration fields based on selected target
  const currentFields = useMemo(() => {
    if (selectedTarget === "medicines") return MEDICINE_IMPORT_FIELDS;
    if (selectedTarget === "prisoners") return PRISONER_IMPORT_FIELDS;
    return PATIENT_IMPORT_FIELDS;
  }, [selectedTarget]);

  const canPreview =
    !!user &&
    canUserPerform(user, "settings", "read") &&
    (selectedTarget === "patients"
      ? canUserPerform(user, "patients", "read")
      : selectedTarget === "medicines"
      ? canUserPerform(user, "pharmacy" as any, "read")
      : canUserPerform(user, "prisoners" as any, "read"));

  const canCommit =
    !!user &&
    canUserPerform(user, "settings", "update") &&
    (selectedTarget === "patients"
      ? canUserPerform(user, "patients", "create")
      : selectedTarget === "medicines"
      ? canUserPerform(user, "pharmacy" as any, "create")
      : canUserPerform(user, "prisoners" as any, "create"));

  const rejectedRows = useMemo(
    () => preview?.rows.filter((row: any) => row.status !== "valid") ?? [],
    [preview],
  );

  const filteredAndSortedRows = useMemo(() => {
    if (!preview?.rows) return [];

    let items = [...preview.rows];

    // 1. Filter by Status
    if (statusFilter !== "all") {
      items = items.filter((row) => row.status === statusFilter);
    }

    // 2. Filter by Search Term (dynamic search across mapped fields: Name, Phone, City, etc.)
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      items = items.filter((row) => {
        const name = String(row.mapped.fullName || row.mapped.name || "").toLowerCase();
        const phone = String(row.mapped.phone || "").toLowerCase();
        const city = String(row.mapped.city || row.mapped.prisonCity || "").toLowerCase();
        const number = String(row.rowNumber);
        return name.includes(term) || phone.includes(term) || city.includes(term) || number.includes(term);
      });
    }

    // 3. Sort dynamically
    items.sort((a, b) => {
      let valA: any = "";
      let valB: any = "";

      if (sortField === "rowNumber") {
        valA = a.rowNumber;
        valB = b.rowNumber;
      } else if (sortField === "status") {
        valA = a.status;
        valB = b.status;
      } else {
        valA = a.mapped[sortField] ?? "";
        valB = b.mapped[sortField] ?? "";
      }

      if (sortField === "age") {
        const numA = Number(valA) || 0;
        const numB = Number(valB) || 0;
        return sortDirection === "asc" ? numA - numB : numB - numA;
      }

      if (sortField === "createdAt" || sortField === "date") {
        const dateA = valA ? new Date(valA).getTime() : 0;
        const dateB = valB ? new Date(valB).getTime() : 0;
        return sortDirection === "asc" ? dateA - dateB : dateB - dateA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDirection === "asc"
        ? strA.localeCompare(strB, "ar")
        : strB.localeCompare(strA, "ar");
    });

    return items;
  }, [preview, searchTerm, statusFilter, sortField, sortDirection]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const handleDownloadTemplate = () => {
    window.open(`/api/import/templates/${selectedTarget}`, "_blank");
    toast.success("تحميل القالب", "تم بدء تحميل قالب الاستيراد المعتمد بنجاح.");
  };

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

      // Suggest mapping
      let suggested: Record<string, string> = {};
      if (selectedTarget === "medicines") {
        suggested = suggestMedicineImportMapping(normalizedHeaders);
      } else if (selectedTarget === "prisoners") {
        suggested = suggestPrisonerImportMapping(normalizedHeaders);
      } else {
        suggested = suggestPatientImportMapping(normalizedHeaders);
      }
      setMapping(suggested);

      toast.success("تمت قراءة الملف", `تم تحميل ${parsedRows.length} صفًا من الملف بنجاح.`);
      setStep(2); // Auto advance to mapping step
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
      const response = await fetch(`/api/import/${selectedTarget}/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
        },
        body: JSON.stringify({ rows, mapping }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إنشاء المعاينة والتحقق الجاف.");
      }

      setPreview(payload);
      toast.success("تم التحقق بنجاح", `تم فحص ${rows.length} صفًا واكتشاف التكرارات المحتملة.`);
      setStep(3); // Go to step 3 (Preview & Validation)
    } catch (previewError) {
      const message = previewError instanceof Error ? previewError.message : "تعذر إنشاء المعاينة والتحقق.";
      setError(message);
      toast.error("فشل التحقق", message);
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
    setStep(4); // Go to step 4 (Progress)

    // Simulate real chunked progress since chunking is fully done inside backend
    let currentPct = 0;
    const interval = setInterval(() => {
      currentPct += 10;
      if (currentPct < 90) {
        setProgress(currentPct);
      }
    }, 100);

    try {
      const response = await fetch(`/api/import/${selectedTarget}/execute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
        },
        body: JSON.stringify({ rows, mapping, skipDuplicates }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "تعذر اعتماد الاستيراد الفعلي.");
      }

      clearInterval(interval);
      setProgress(100);
      setResult(payload);
      toast.success("اكتمل الاستيراد", `تم استيراد ${payload.importedRows} سجلًا بنجاح (دفعة #${payload.batchId}).`);
      setStep(5); // Go to step 5 (Summary)
    } catch (commitError) {
      clearInterval(interval);
      const message = commitError instanceof Error ? commitError.message : "تعذر اعتماد الاستيراد.";
      setError(message);
      toast.error("فشل الاستيراد", message);
      setStep(3); // Fallback to preview step to let user correct and try again
    } finally {
      setCommitLoading(false);
    }
  };

  const handleExportRejected = async () => {
    if (rejectedRows.length === 0) return;

    await downloadExcelWorkbook(`import-rejected-rows-${selectedTarget}.xlsx`, [
      {
        name: "rejected_rows",
        rows: rejectedRows.map((row: any) => ({
          "رقم الصف في الملف الأصلي": row.rowNumber,
          "حالة الصف": translateStatus(row.status),
          "الأخطاء البرمجية": row.errors.join(" | "),
          "التكرارات المكتشفة": row.duplicates.map((item: any) => item.message).join(" | "),
          ...row.source,
        })),
      },
    ]);
  };

  const handleReset = () => {
    setStep(1);
    setFileName("");
    setHeaders([]);
    setRows([]);
    setMapping({});
    setPreview(null);
    setResult(null);
    setProgress(0);
    setError("");
  };

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3 overflow-x-hidden">
        {/* Title Panel */}
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">Data Wizard</p>
          <h1 className="mt-1 text-lg font-black">معالج استيراد البيانات الذكي</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            نظام متقدم وآمن للغاية يتيح استيراد سجلات المرضى والأصناف الطبية وقوائم النزلاء من ملفات Excel مباشرة، مع كشف فوري وذكي للتكرارات والأخطاء.
          </p>
        </section>

        {/* Dynamic Step indicator tabs */}
        <div className="grid grid-cols-5 gap-1 rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-1 text-center text-xs font-bold md:gap-2">
          {[
            "1. اختيار الوحدة",
            "2. ربط الأعمدة",
            "3. الفحص والمعاينة",
            "4. معالجة الدفعات",
            "5. تقرير الملخص",
          ].map((title, i) => {
            const index = i + 1;
            const isActive = step === index;
            const isCompleted = step > index;
            return (
              <div
                key={title}
                className={`rounded-[1.1rem] py-2.5 transition ${
                  isActive
                    ? "bg-[var(--accent)] text-slate-950 font-black shadow-md"
                    : isCompleted
                    ? "text-[var(--accent)] bg-[var(--accent)]/5"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <span className="hidden sm:inline">{title}</span>
                <span className="sm:hidden">{index}</span>
              </div>
            );
          })}
        </div>

        {error ? (
          <div className="rounded-[1.35rem] border border-rose-500/20 bg-rose-500/10 p-3.5 text-sm font-bold text-rose-300 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              className="text-xs hover:text-white px-2 py-1 rounded bg-rose-500/20"
            >
              إغلاق التنبيه
            </button>
          </div>
        ) : null}

        {/* STEP 1: MODULE SELECT & EXCEL TEMPLATE */}
        {step === 1 && (
          <StepSection
            number="1"
            title="اختيار نموذج البيانات وتحميل القالب المعتمد"
            description="الرجاء اختيار نوع البيانات المراد استيرادها وتحميل قالب ملف Excel المهيأ مسبقًا لتسريع عملية الربط."
          >
            <div className="grid gap-3 md:grid-cols-3">
              {targetCards.map((target) => (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => setSelectedTarget(target.id)}
                  className={`rounded-[1.35rem] border p-4 text-right transition ${
                    selectedTarget === target.id
                      ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-[0_0_24px_var(--accent-ring)]"
                      : "border-[var(--border-color)] bg-[var(--surface-2)]"
                  } active:scale-[0.99]`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-black text-white">{target.title}</h3>
                      <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">{target.description}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-4 p-4 rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-black text-white">تحميل قالب Excel فارغ وجاهز</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">يحتوي القالب على كافة الأعمدة المطلوبة باللغة العربية لتسهيل الربط التلقائي.</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="rounded-xl border border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-slate-950 px-4 py-2 text-xs font-black transition shrink-0"
              >
                تحميل القالب المعتمد (.xlsx)
              </button>
            </div>

            <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <label className="text-sm font-black text-white">رفع ملف البيانات (يدعم: Excel, CSV, TXT, Word .docx)</label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt,.docx"
                disabled={parsing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleUploadExcel(file);
                  }
                }}
                className="field-control mt-3 file:ml-4 file:rounded-xl file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:font-bold file:text-slate-950 file:cursor-pointer"
              />
              {parsing ? <LoadingBlock label="جارٍ قراءة وفحص وتنسيق ملف البيانات المرفوع..." /> : null}
            </div>
          </StepSection>
        )}

        {/* STEP 2: COLUMN MAPPING */}
        {step === 2 && (
          <StepSection
            number="2"
            title="تحديد وربط أعمدة ملف Excel بالحقول المقابلة"
            description="قم بربط كل عمود تم اكتشافه في ملفك بالحقل الصحيح في نظام Humanity. يمكنك استخدام ميزة الربط التلقائي الذكي."
          >
            {headers.length === 0 ? (
              <EmptyState title="لا توجد أعمدة متوفرة" description="الرجاء العودة خطوة للخلف ورفع ملف excel صالح." />
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <span className="text-xs text-[var(--text-muted)]">اسم الملف: <strong className="text-white">{fileName}</strong> • يحتوي على {rows.length} صفًا.</span>
                  <button
                    type="button"
                    onClick={() => {
                      let auto: Record<string, string> = {};
                      if (selectedTarget === "medicines") auto = suggestMedicineImportMapping(headers);
                      else if (selectedTarget === "prisoners") auto = suggestPrisonerImportMapping(headers);
                      else auto = suggestPatientImportMapping(headers);
                      setMapping(auto);
                      toast.success("ربط تلقائي", "تم مطابقة وتعبئة الحقول المقترحة تلقائيًا.");
                    }}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] hover:border-[var(--accent)] px-3 py-1.5 text-xs font-black transition"
                  >
                    تعبئة مطابقة تلقائية ذكية ✨
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {currentFields.map((field) => (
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
                            [field.key]: event.target.value || "",
                          }))
                        }
                        className="field-control mt-3"
                      >
                        <option value="">بدون ربط (تجاهل)</option>
                        {headers.map((header) => (
                          <option key={`${field.key}-${header}`} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePreview()}
                    disabled={previewLoading || !canPreview}
                    className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-slate-950 shadow-md active:scale-[0.99] disabled:opacity-50 transition"
                  >
                    {previewLoading ? "جارٍ التحقق جافًا..." : "الفحص والمعاينة (Dry Run) 🚀"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold transition"
                  >
                    السابق
                  </button>
                </div>
              </div>
            )}
          </StepSection>
        )}

        {/* STEP 3: PREVIEW & DRY RUN VALIDATION */}
        {step === 3 && preview && (
          <StepSection
            number="3"
            title="نتائج الفحص التلقائي والتحقق الجاف"
            description="في هذه الخطوة يمكنك معاينة البيانات قبل الحفظ الفعلي. تم كشف السجلات الصالحة، السجلات المكررة، والأخطاء بدقة."
          >
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
              <SummaryCard label="إجمالي الصفوف" value={String(preview.summary.totalRows)} />
              <SummaryCard label="سجلات صالحة" value={String(preview.summary.validRows)} accent="cyan" />
              <SummaryCard label="مكررة محتملة" value={String(preview.summary.duplicateRows)} accent="gold" />
              <SummaryCard label="غير صالحة (أخطاء)" value={String(preview.summary.invalidRows)} accent="rose" />
            </div>

            {/* Error logs */}
            {rejectedRows.length > 0 && (
              <div className="rounded-[1.35rem] border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
                <h3 className="text-sm font-black text-amber-300">تنبيهات الأخطاء والتكرار</h3>
                <div className="max-h-[160px] overflow-y-auto space-y-2 text-xs">
                  {rejectedRows.map((row: any) => (
                    <div key={`reject-${row.rowNumber}`} className="flex items-start gap-2 border-b border-[var(--border-color)]/30 pb-2">
                      <span className="rounded bg-[var(--surface-1)] px-1.5 py-0.5 text-[var(--accent)] font-bold">صف {row.rowNumber}</span>
                      <p className="text-[var(--text-muted)] leading-5">
                        {row.errors.join(" • ") || row.duplicates.map((d: any) => d.message).join(" • ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* dynamic interactive search and filtering controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)]">
              <div className="flex-1">
                <label className="block text-xs font-black text-[var(--text-muted)] mb-1">بحث سريع في السجلات المستوردة...</label>
                <input
                  type="text"
                  placeholder="اكتب كلمة البحث (الاسم، الهاتف، المنطقة)..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="field-control w-full"
                />
              </div>
              <div className="w-full md:w-64">
                <label className="block text-xs font-black text-[var(--text-muted)] mb-1">تصفية حسب حالة السجل</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="field-control w-full"
                >
                  <option value="all">الكل ({preview.rows.length} صف)</option>
                  <option value="valid">جاهز وصالح للاستيراد ({preview.rows.filter((r: any) => r.status === "valid").length})</option>
                  <option value="duplicate">تكرار محتمل ({preview.rows.filter((r: any) => r.status === "duplicate").length})</option>
                  <option value="invalid">أخطاء وغير صالح ({preview.rows.filter((r: any) => r.status === "invalid").length})</option>
                </select>
              </div>
            </div>

            {/* Detailed Preview Table */}
            <div className="overflow-x-auto rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] hidden lg:block">
              <table className="min-w-[920px] w-full text-right text-sm">
                <thead className="bg-[var(--surface-1)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("rowNumber")}>
                      رقم الصف {sortField === "rowNumber" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("fullName")}>
                      اسم السجل {sortField === "fullName" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("age")}>
                      العمر {sortField === "age" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("city")}>
                      المنطقة / المدينة {sortField === "city" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("createdAt")}>
                      تاريخ الإنشاء {sortField === "createdAt" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3 cursor-pointer select-none hover:text-white transition" onClick={() => handleSort("status")}>
                      الحالة {sortField === "status" ? (sortDirection === "asc" ? "▲" : "▼") : ""}
                    </th>
                    <th className="px-4 py-3">التفاصيل والأخطاء</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedRows.slice(0, 100).map((row: any) => (
                    <tr key={row.rowNumber} className="border-t border-[var(--border-color)] align-top hover:bg-white/5">
                      <td className="px-4 py-3 font-black text-white">{row.rowNumber}</td>
                      <td className="px-4 py-3 font-medium">{row.mapped.fullName || row.mapped.name || "-"}</td>
                      <td className="px-4 py-3">{row.mapped.age ?? "-"}</td>
                      <td className="px-4 py-3">{row.mapped.city || row.mapped.prisonCity || "-"}</td>
                      <td className="px-4 py-3 text-xs">
                        {row.mapped.createdAt ? new Date(row.mapped.createdAt).toLocaleDateString("ar-YE") : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill label={translateStatus(row.status)} tone={row.status} />
                      </td>
                      <td className="px-4 py-3 text-xs leading-6 text-[var(--text-muted)]">
                        {row.errors.join(" | ") || row.duplicates.map((item: any) => item.message).join(" | ") || "جاهز وآمن للاستيراد"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredAndSortedRows.length > 100 && (
                <p className="p-3.5 text-center text-xs text-[var(--text-muted)] border-t border-[var(--border-color)]">تتم معاينة أول 100 صف مصنف ومفهرس فقط للتصفح السريع.</p>
              )}
            </div>

            {/* Mobile View */}
            <div className="grid gap-2 lg:hidden">
              {filteredAndSortedRows.slice(0, 30).map((row: any) => (
                <MobileListCard
                  key={row.rowNumber}
                  title={row.mapped.fullName || row.mapped.name || `صف ${row.rowNumber}`}
                  subtitle={`الصف ${row.rowNumber} • ${row.mapped.city || row.mapped.prisonCity || "-"} • العمر: ${row.mapped.age ?? "-"}`}
                  meta={<StatusPill label={translateStatus(row.status)} tone={row.status} />}
                  details={
                    <div className="space-y-1 text-xs text-[var(--text-muted)]">
                      {row.errors.length > 0 && <p className="text-rose-300">{row.errors.join(" | ")}</p>}
                      {row.duplicates.length > 0 && <p className="text-amber-300">{row.duplicates.map((d: any) => d.message).join(" | ")}</p>}
                    </div>
                  }
                />
              ))}
            </div>

            {/* Execution action inputs */}
            <div className="mt-4 space-y-4">
              <label className="flex items-center gap-3 rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(event) => setSkipDuplicates(event.target.checked)}
                  className="h-4 w-4"
                />
                تخطي السجلات المكررة تلقائيًا لمنع تلف السجلات القائمة
              </label>

              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void handleCommit()}
                  disabled={preview.summary.validRows === 0 || commitLoading || !canCommit || !skipDuplicates}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-slate-950 shadow-md transition active:scale-[0.99] disabled:opacity-50"
                >
                  اعتماد استيراد السجلات الصالحة ({preview.summary.validRows} سجل) 💾
                </button>
                <button
                  type="button"
                  onClick={handleExportRejected}
                  disabled={rejectedRows.length === 0}
                  className="rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-300 hover:bg-rose-500 hover:text-white px-4 py-2.5 text-sm font-bold transition"
                >
                  تصدير صفوف الأخطاء المرفوضة 📥
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold transition"
                >
                  تعديل الربط
                </button>
              </div>
            </div>
          </StepSection>
        )}

        {/* STEP 4: IMPORT PROGRESS CHUNK */}
        {step === 4 && (
          <StepSection
            number="4"
            title="معالجة البيانات وتقسيمها إلى دفعات آمنة"
            description="نظام الدفعات يعمل الآن على حفظ السجلات في قاعدة البيانات على شكل دفعات صغيرة منعا لحدوث تجميد أو انتهاء وقت الجلسة."
          >
            <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-6 space-y-4 text-center">
              <LoadingBlock label="جارٍ معالجة وتخزين السجلات الصالحة..." />

              <div className="space-y-1">
                <div className="flex justify-between items-center text-xs font-black text-[var(--accent)]">
                  <span>نسبة الإنجاز: {progress}%</span>
                  <span>معالجة 50 صف بكل دفعة</span>
                </div>
                <div className="w-full bg-[var(--surface-1)] h-3 rounded-full overflow-hidden border border-[var(--border-color)]">
                  <div
                    className="bg-[var(--accent)] h-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
              <p className="text-xs text-[var(--text-muted)]">الرجاء عدم إغلاق المتصفح أو إنهاء الجلسة أثناء كتابة السجلات.</p>
            </div>
          </StepSection>
        )}

        {/* STEP 5: SUMMARY REPORT */}
        {step === 5 && result && (
          <StepSection
            number="5"
            title="اكتمل معالج الاستيراد بنجاح"
            description="تم حفظ وتوثيق عملية الاستيراد كدفعة معتمدة ومؤرشفة في سجلات النظام وسجلات الرقابة والتدقيق (Audit Log)."
          >
            <div className="rounded-[1.35rem] border border-cyan-500/20 bg-cyan-500/5 p-4 text-center space-y-2">
              <span className="text-3xl">🎉</span>
              <h3 className="text-sm font-black text-cyan-300">تمت العملية بنجاح!</h3>
              <p className="text-xs text-[var(--text-muted)]">تم توليد وحفظ رقم الدفعة المرجعية للاستيراد كمعرف موثق.</p>
              <div className="inline-block px-3 py-1 rounded bg-[var(--surface-1)] border border-[var(--border-color)] text-[var(--accent)] text-xs font-black mt-2">
                الدفعة المرجعية المعتمدة: #{result.batchId}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 xl:grid-cols-5">
              <SummaryCard label="إجمالي الصفوف المستلمة" value={String(result.totalRows)} />
              <SummaryCard label="تم استيرادها وحفظها" value={String(result.importedRows)} accent="cyan" />
              <SummaryCard label="تم تخطيها (تكرار)" value={String(result.skippedRows)} accent="gold" />
              <SummaryCard label="مرفوضة (أخطاء)" value={String(result.failedRows)} accent="rose" />
              <SummaryCard label="إجمالي التكرار" value={String(result.duplicateRows)} accent="gold" />
            </div>

            <div className="rounded-[1.35rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 space-y-2">
              <h3 className="text-sm font-black text-white">أرشفة سجلات التدقيق والرقابة (Audit System)</h3>
              <p className="text-xs text-[var(--text-muted)] leading-5">
                تم ربط جميع السجلات المستوردة بالرقم المرجعي للدُفعة <strong className="text-white">#{result.batchId}</strong>. يمكنك في أي وقت تعقب السجلات المدخلة في لوحة تحكم التقارير أو القيام بعملية تراجع آمنة عند الحاجة. كما تم قيد هذه العملية باسم المستخدم الحالي كإجراء تدقيقي صارم.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-slate-950 shadow-md transition active:scale-[0.99]"
              >
                استيراد ملف جديد 🔄
              </button>
              <Link
                href={selectedTarget === "patients" ? "/patients" : selectedTarget === "medicines" ? "/pharmacy" : "/prisoners" as any}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold text-center flex items-center transition"
              >
                الذهاب للوحة العرض
              </Link>
            </div>
          </StepSection>
        )}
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
