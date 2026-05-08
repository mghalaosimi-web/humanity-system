"use client";

import { useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ImageUploadField from "@/components/shared/image-upload-field";
import ExportActions from "@/components/shared/export-actions";
import PaginationControls from "@/components/shared/pagination-controls";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import { useCasesData, useHospitalServicesData, usePharmacyData, usePrisonersData } from "@/hooks/use-system-data";
import { addAuditEntry } from "@/lib/audit";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, formatExportDate, openPdfReport } from "@/lib/export";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { TreatmentFormValues, TreatmentRecord } from "@/types/pharmacy";

const emptyTreatmentForm: TreatmentFormValues = {
  medicineName: "",
  quantity: "1",
  price: "",
  sourceType: "outside",
  providerName: "",
  prescriptionImageUrl: "",
  notes: "",
};

export default function PharmacyPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: services } = useHospitalServicesData();
  const { records: treatments, createRecord, updateRecord, deleteRecord, isReady } = usePharmacyData();

  const patientOptions = useMemo(
    () => [
      ...cases.map((item) => ({
        key: `case-${item.id}`,
        recordId: item.id,
        source: "case" as const,
        name: item.name,
        diagnosis: item.diagnosis,
        hospital: item.hospital,
      })),
      ...prisoners.map((item) => ({
        key: `prisoner-${item.id}`,
        recordId: item.id,
        source: "prisoner" as const,
        name: item.name,
        diagnosis: item.diagnosis,
        hospital: item.hospital,
      })),
    ],
    [cases, prisoners],
  );

  const [selectedPatientKey, setSelectedPatientKey] = useState(patientOptions[0]?.key ?? "");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedTreatmentId, setSelectedTreatmentId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "inside" | "outside">("all");
  const [form, setForm] = useState<TreatmentFormValues>(emptyTreatmentForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<TreatmentRecord | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const selectedPatient = patientOptions.find((item) => item.key === selectedPatientKey) ?? null;
  const canUseInternalPricing =
    form.sourceType === "inside" &&
    !!selectedPatient &&
    selectedPatient.hospital.includes("الجمهورية");

  const filteredTreatments = useMemo(() => treatments.filter((item) => {
    const query = debouncedSearch.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [item.patientName, item.diagnosis, item.medicineName, item.providerName ?? "", item.notes]
        .join(" ")
        .toLowerCase()
        .includes(query);

    const matchesDate =
      !dateFilter || item.createdAt.slice(0, 10) === dateFilter;
    const matchesStatus = statusFilter === "all" || item.sourceType === statusFilter;

    return matchesSearch && matchesDate && matchesStatus;
  }), [dateFilter, debouncedSearch, statusFilter, treatments]);
  const treatmentsPagination = usePagination(filteredTreatments, 10);
  const selectedTreatment =
    treatments.find((item) => item.id === selectedTreatmentId) ?? treatmentsPagination.paginatedItems[0] ?? null;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayTotal = treatments
    .filter((item) => item.createdAt.slice(0, 10) === todayKey)
    .reduce((sum, item) => sum + item.price, 0);
  const totalCost = filteredTreatments.reduce((sum, item) => sum + item.price, 0);

  const exportRows = filteredTreatments.map((item) => ({
    patientName: item.patientName,
    diagnosis: item.diagnosis,
    medicineName: item.medicineName,
    quantity: item.quantity,
    sourceType: item.sourceType === "inside" ? "داخلي" : "خارجي",
    providerName: item.providerName || "غير محدد",
    price: formatCurrency(item.price),
    notes: item.notes || "لا يوجد",
    createdAt: formatExportDate(item.createdAt),
  }));

  const handlePriceAutofill = (medicineName: string) => {
    const matchedService = services.find((item) => item.name === medicineName && item.isActive);
    if (!matchedService || !canUseInternalPricing) {
      return;
    }

    setForm((current) => ({
      ...current,
      medicineName,
      price: String(matchedService.discountedPrice),
      providerName: "هيئة المستشفى الجمهوري بحجة",
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyTreatmentForm);
  };

  const handleSave = async () => {
    if (!selectedPatient || !form.medicineName.trim()) {
      toast.error("بيانات العلاج ناقصة", "اختر الحالة وأدخل اسم الدواء أو الوصفة قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);

    const nextRecord: Omit<TreatmentRecord, "id"> = {
      caseId: selectedPatient.source === "case" ? selectedPatient.recordId : undefined,
      patientName: selectedPatient.name,
      diagnosis: selectedPatient.diagnosis,
      medicineName: form.medicineName.trim(),
      quantity: Number(form.quantity || 1),
      price: Number(form.price || 0),
      sourceType: form.sourceType,
      providerName:
        form.providerName.trim() ||
        (form.sourceType === "inside" ? "هيئة المستشفى الجمهوري بحجة" : "جهة خارجية"),
      prescriptionImageUrl: form.prescriptionImageUrl.trim(),
      notes: form.notes.trim(),
      createdAt:
        editingId !== null
          ? treatments.find((item) => item.id === editingId)?.createdAt ?? new Date().toISOString()
          : new Date().toISOString(),
    };

    try {
      if (editingId !== null) {
        const updated = await updateRecord(editingId, {
          id: editingId,
          ...nextRecord,
        });
        addAuditEntry({
          action: "تعديل",
          module: "الصيدلية",
          entityId: updated.id,
          entityName: updated.patientName,
          actor: user,
          details: `تعديل وصفة دوائية: ${updated.medicineName}.`,
        });
        toast.success("تم تحديث العلاج", `تم تحديث ${updated.medicineName} بنجاح.`);
      } else {
        const created = await createRecord(nextRecord);
        addAuditEntry({
          action: "إضافة",
          module: "الصيدلية",
          entityId: created.id,
          entityName: created.patientName,
          actor: user,
          details: `إضافة وصفة دوائية جديدة: ${created.medicineName}.`,
        });
        toast.success("تم حفظ العلاج", `تمت إضافة ${created.medicineName} إلى سجل الصيدلية.`);
      }

      resetForm();
    } catch (error) {
      toast.error(
        "تعذر حفظ العلاج",
        error instanceof Error ? error.message : "حدث خطأ أثناء حفظ وصفة الصيدلية.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestDelete = (record: TreatmentRecord) => {
    setPendingDeleteRecord(record);
  };

  const handleDelete = async () => {
    if (!pendingDeleteRecord) {
      return;
    }
    const record = pendingDeleteRecord;

    try {
      await deleteRecord(record.id);
      addAuditEntry({
        action: "حذف",
        module: "الصيدلية",
        entityId: record.id,
        entityName: record.patientName,
        actor: user,
        details: `حذف وصفة دوائية: ${record.medicineName}.`,
      });
      setPendingDeleteRecord(null);
      toast.success("تم حذف العلاج", `تم حذف ${record.medicineName} من السجل.`);
      if (editingId === record.id) {
        resetForm();
      }
      if (selectedTreatmentId === record.id) {
        setSelectedTreatmentId(null);
      }
    } catch (error) {
      toast.error(
        "فشل حذف العلاج",
        error instanceof Error ? error.message : "حدث خطأ أثناء حذف العلاج.",
      );
    }
  };

  const handleEdit = (record: TreatmentRecord) => {
    setEditingId(record.id);
    setSelectedTreatmentId(record.id);
    const matchingPatient =
      patientOptions.find((item) => item.name === record.patientName && item.diagnosis === record.diagnosis) ??
      patientOptions[0];

    setSelectedPatientKey(matchingPatient?.key ?? "");
    setForm({
      medicineName: record.medicineName,
      quantity: String(record.quantity),
      price: String(record.price),
      sourceType: record.sourceType,
      providerName: record.providerName || "",
      prescriptionImageUrl: record.prescriptionImageUrl || "",
      notes: record.notes,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("pharmacy-report.xlsx", [
      {
        name: "الصيدلية",
        rows: exportRows.map((item) => ({
          "اسم المستفيد": item.patientName,
          "التشخيص": item.diagnosis,
          "الدواء": item.medicineName,
          "الكمية": item.quantity,
          "الجهة": item.providerName,
          "المصدر": item.sourceType,
          "السعر": item.price,
          "ملاحظات": item.notes,
          "التاريخ": item.createdAt,
        })),
      },
    ]);
    toast.success("تم تصدير الصيدلية", "تم إنشاء ملف Excel لسجل العلاجات الحالي.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "تقرير الصيدلية",
      fileName: "pharmacy-report",
      filtersLabel: [search ? `بحث: ${search}` : null, dateFilter ? `التاريخ: ${dateFilter}` : null]
        .filter(Boolean)
        .join(" - "),
      stats: [
        { label: "عدد العلاجات", value: filteredTreatments.length.toString() },
        { label: "إجمالي الفترة", value: formatCurrency(totalCost) },
        { label: "إجمالي اليوم", value: formatCurrency(todayTotal) },
      ],
      columns: [
        { key: "patientName", label: "المستفيد" },
        { key: "diagnosis", label: "التشخيص" },
        { key: "medicineName", label: "الدواء" },
        { key: "quantity", label: "الكمية" },
        { key: "sourceType", label: "المصدر" },
        { key: "providerName", label: "الجهة" },
        { key: "price", label: "السعر" },
      ],
      rows: exportRows,
      note: "هذا التقرير يعرض وصفات الصيدلية مع تمييز المصدر الداخلي والخارجي والتكلفة التشغيلية.",
    });
    toast.success("تم تجهيز PDF", "تم فتح تقرير الصيدلية الجاهز للطباعة.");
  };

  return (
    <ProtectedPage section="pharmacy">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">وحدة الصيدلية</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">إدارة العلاج والوصفات بشكل سريع ومناسب للعمل اليومي</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            اختر الحالة أو السجين، حدّد إن كان العلاج داخليًا أو خارجيًا، ثم سجّل الكمية والتكلفة والجهة والوصفة المرفقة.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard title="إجمالي علاجات اليوم" value={formatCurrency(todayTotal)} />
          <MetricCard title="إجمالي الفترة المعروضة" value={formatCurrency(totalCost)} />
          <MetricCard title="عدد السجلات المعروضة" value={filteredTreatments.length.toString()} />
        </div>

        {!isReady || !casesReady || !prisonersReady ? (
          <LoadingBlock label="جارٍ تحميل بيانات الصيدلية..." />
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">
              {editingId ? "تعديل وصفة / علاج" : "إضافة وصفة / علاج"}
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label="المستفيد" className="md:col-span-2">
                <select
                  value={selectedPatientKey}
                  onChange={(event) => setSelectedPatientKey(event.target.value)}
                  className={fieldClass}
                >
                  {patientOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name} - {item.source === "case" ? "حالة" : "سجين"}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="التشخيص" className="md:col-span-2">
                <textarea value={selectedPatient?.diagnosis ?? ""} disabled className={`${fieldClass} min-h-24 opacity-80`} />
              </Field>

              <Field label="اسم الدواء / الخدمة">
                <input
                  value={form.medicineName}
                  onChange={(event) => setForm((current) => ({ ...current, medicineName: event.target.value }))}
                  className={fieldClass}
                  placeholder="مثال: مضاد حيوي / جلسة علاج"
                />
              </Field>

              <Field label="الكمية">
                <input
                  type="number"
                  value={form.quantity}
                  onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                  className={fieldClass}
                />
              </Field>

              <Field label="المصدر">
                <select
                  value={form.sourceType}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sourceType: event.target.value as TreatmentFormValues["sourceType"],
                    }))
                  }
                  className={fieldClass}
                >
                  <option value="inside">داخل المستشفى الجمهوري</option>
                  <option value="outside">خارج المستشفى</option>
                </select>
              </Field>

              <Field label="الجهة">
                <input
                  value={form.providerName}
                  onChange={(event) => setForm((current) => ({ ...current, providerName: event.target.value }))}
                  className={fieldClass}
                  placeholder="مثال: صيدلية خارجية / مركز أشعة"
                />
              </Field>

              <Field label="السعر">
                <input
                  type="number"
                  value={form.price}
                  onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                  className={fieldClass}
                  placeholder="أدخل السعر"
                />
              </Field>

              <Field label="تسعير داخلي سريع">
                <select
                  value=""
                  onChange={(event) => {
                    if (event.target.value) {
                      handlePriceAutofill(event.target.value);
                    }
                  }}
                  className={fieldClass}
                  disabled={!canUseInternalPricing}
                >
                  <option value="">اختر خدمة داخلية</option>
                  {services
                    .filter((item) => item.isActive)
                    .map((item) => (
                      <option key={item.id} value={item.name}>
                        {item.name} - {formatCurrency(item.discountedPrice)}
                      </option>
                    ))}
                </select>
              </Field>

              <div className="md:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                {canUseInternalPricing
                  ? "يمكن استخدام تسعير المستشفى الجمهوري بحجة مع الخصم التلقائي 30% عند اختيار خدمة داخلية مناسبة."
                  : "إذا كان العلاج خارج المستشفى أو الحالة ليست في الجمهوري، فيتم إدخال السعر يدويًا بدون خصم تلقائي."}
              </div>

              <Field label="ملاحظات" className="md:col-span-2">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  className={`${fieldClass} min-h-28`}
                  placeholder="تعليمات الصرف أو تفاصيل الوصفة"
                />
              </Field>

              <div className="md:col-span-2">
                <ImageUploadField
                  label="صورة الوصفة"
                  value={form.prescriptionImageUrl}
                  onChange={(value) => setForm((current) => ({ ...current, prescriptionImageUrl: value }))}
                  helper="يمكن إرفاق صورة الوصفة أو صورة العلاج لتوثيق الصرف."
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSubmitting}
                className="accent-button rounded-2xl px-5 py-3 font-black disabled:opacity-60"
              >
                {isSubmitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديل" : "إضافة علاج"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                disabled={isSubmitting}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black"
              >
                إلغاء / تفريغ
              </button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-black">علاجات اليوم وسجل الصرف</h2>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  ابحث بسرعة، صفِّ بالتاريخ، وصدّر الجدول الحالي إلى PDF أو Excel.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="accent-button rounded-2xl px-4 py-3 text-sm font-black"
                >
                  إضافة علاج
                </button>
                <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ابحث باسم المستفيد أو الدواء أو الجهة"
                  className={`${fieldClass} lg:max-w-sm`}
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(event) => setDateFilter(event.target.value)}
                  className={`${fieldClass} lg:max-w-xs`}
                />
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as "all" | "inside" | "outside")}
                  className={`${fieldClass} lg:max-w-xs`}
                >
                  <option value="all">كل الحالات</option>
                  <option value="inside">داخلي</option>
                  <option value="outside">خارجي</option>
                </select>
              </div>
            </div>

            {filteredTreatments.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  title="لا توجد علاجات مطابقة"
                  description="ابدأ بإضافة وصفة جديدة أو غيّر البحث والتاريخ لعرض النتائج."
                />
              </div>
            ) : (
              <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_20rem]">
                <div>
                  <div className="grid gap-3 md:hidden">
                    {treatmentsPagination.paginatedItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedTreatmentId(item.id)}
                        className={`rounded-[1.5rem] border p-4 text-right transition ${
                          selectedTreatmentId === item.id
                            ? "border-[var(--accent)]/45 bg-[var(--surface-1)] shadow-[0_16px_36px_var(--accent-ring)]"
                            : "border-[var(--border-color)] bg-[var(--surface-2)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-black">{item.patientName}</p>
                            <p className="mt-1 text-sm text-[var(--muted)]">{item.diagnosis}</p>
                          </div>
                          <StatusBadge sourceType={item.sourceType} />
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                          <CardMeta label="الدواء" value={item.medicineName} />
                          <CardMeta label="الكمية" value={String(item.quantity)} />
                          <CardMeta label="التاريخ" value={new Date(item.createdAt).toLocaleDateString("ar-YE")} />
                          <CardMeta label="السعر" value={formatCurrency(item.price)} />
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="table-shell hidden md:block">
                    <table className="w-full min-w-[1280px] text-right">
                      <thead className="sticky top-0 z-10 bg-[color-mix(in_srgb,var(--surface-1)_97%,transparent)] backdrop-blur-xl">
                        <tr>
                          {["المستفيد", "التشخيص", "الدواء", "الكمية", "الحالة", "الجهة", "السعر", "التاريخ", "إجراء"].map((head) => (
                            <th key={head} className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]">
                              {head}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {treatmentsPagination.paginatedItems.map((item) => (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedTreatmentId(item.id)}
                            className={`cursor-pointer transition hover:bg-[var(--surface-2)] ${
                              selectedTreatmentId === item.id ? "bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]" : ""
                            }`}
                          >
                            <td className="border-b border-[var(--border-color)] px-4 py-4 font-bold">{item.patientName}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">{item.diagnosis}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">{item.medicineName}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">{item.quantity}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">
                              <StatusBadge sourceType={item.sourceType} />
                            </td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">{item.providerName || "غير محدد"}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.price)}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">
                              {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                            </td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={(event) => { event.stopPropagation(); handleEdit(item); }} className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300">
                                  تعديل
                                </button>
                                <button type="button" onClick={(event) => { event.stopPropagation(); requestDelete(item); }} className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300">
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <aside className="glass-panel h-fit rounded-[1.75rem] p-5">
                  <p className="text-sm font-bold text-[var(--accent)]">تفاصيل العلاج</p>
                  {selectedTreatment ? (
                    <div className="mt-4 space-y-4">
                      <div>
                        <h3 className="text-xl font-black">{selectedTreatment.patientName}</h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">{selectedTreatment.diagnosis}</p>
                      </div>
                      <StatusBadge sourceType={selectedTreatment.sourceType} />
                      <DetailRow label="الدواء" value={selectedTreatment.medicineName} />
                      <DetailRow label="الكمية" value={String(selectedTreatment.quantity)} />
                      <DetailRow label="السعر" value={formatCurrency(selectedTreatment.price)} />
                      <DetailRow label="الجهة" value={selectedTreatment.providerName || "غير محدد"} />
                      <DetailRow label="التاريخ" value={new Date(selectedTreatment.createdAt).toLocaleString("ar-YE")} />
                      <DetailRow label="ملاحظات" value={selectedTreatment.notes || "لا توجد ملاحظات"} />
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(selectedTreatment)}
                          className="rounded-2xl bg-sky-500/15 px-4 py-3 text-sm font-black text-sky-300"
                        >
                          تعديل مباشر
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(selectedTreatment)}
                          className="rounded-2xl bg-rose-500/15 px-4 py-3 text-sm font-black text-rose-300"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-color)] p-5 text-center text-sm text-[var(--muted)]">
                      اختر صفًا من الجدول لعرض التفاصيل والتعديل المباشر.
                    </div>
                  )}
                </aside>
              </div>
            )}
            <PaginationControls
              page={treatmentsPagination.page}
              totalPages={treatmentsPagination.totalPages}
              totalItems={treatmentsPagination.totalItems}
              rangeStart={treatmentsPagination.rangeStart}
              rangeEnd={treatmentsPagination.rangeEnd}
              onPageChange={treatmentsPagination.setPage}
              onNext={treatmentsPagination.nextPage}
              onPrevious={treatmentsPagination.previousPage}
            />
          </section>
        </div>
      </div>
        <ConfirmDialog
          open={pendingDeleteRecord !== null}
          title="تأكيد حذف العلاج"
          description={pendingDeleteRecord ? `سيتم حذف ${pendingDeleteRecord.medicineName} من سجل الصيدلية الحالي.` : ""}
          confirmLabel="حذف"
          cancelLabel="إلغاء"
          tone="danger"
          onCancel={() => setPendingDeleteRecord(null)}
          onConfirm={() => void handleDelete()}
        />
    </ProtectedPage>
  );
}

function StatusBadge({ sourceType }: { sourceType: TreatmentRecord["sourceType"] }) {
  const inside = sourceType === "inside";

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${
        inside
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-amber-500/30 bg-amber-500/10 text-amber-300"
      }`}
    >
      {inside ? "داخلي" : "خارجي"}
    </span>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-sm font-black leading-7">{value}</p>
    </div>
  );
}

function CardMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-1 font-black">{value}</p>
    </div>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60";

