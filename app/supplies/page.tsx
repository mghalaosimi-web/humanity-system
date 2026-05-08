"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ExportActions from "@/components/shared/export-actions";
import SuppliesStats from "@/components/supplies/supplies-stats";
import SupplyForm from "@/components/supplies/supply-form";
import SuppliesTable from "@/components/supplies/supplies-table";
import {
  useCasesData,
  usePrisonersData,
  useSuppliesData,
} from "@/hooks/use-system-data";
import { addAuditEntry } from "@/lib/audit";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, formatExportDate, openPdfReport } from "@/lib/export";
import { useCurrentUser } from "@/providers/current-user-provider";
import { MedicalSupplyFormValues, MedicalSupplyRecord } from "@/types/supply";

const emptyForm: MedicalSupplyFormValues = {
  patientName: "",
  patientSource: "حالة",
  supplyType: "",
  supplyName: "",
  price: "",
  notes: "",
};

export default function SuppliesPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { records: cases } = useCasesData();
  const { records: prisoners } = usePrisonersData();
  const {
    records: supplies,
    createRecord,
    updateRecord,
    deleteRecord,
    isReady,
  } = useSuppliesData();
  const [form, setForm] = useState<MedicalSupplyFormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDeleteId, setActiveDeleteId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const patientOptions = [
    ...cases.map((item) => ({ name: item.name, source: "حالة" as const })),
    ...prisoners.map((item) => ({ name: item.name, source: "سجين" as const })),
  ];

  const filteredSupplies = supplies.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [
        item.patientName,
        item.patientSource,
        item.supplyType,
        item.supplyName,
        item.notes,
      ].some((value) => value.toLowerCase().includes(query));

    const matchesFilter = filter === "all" || item.supplyType === filter;

    return matchesSearch && matchesFilter;
  });

  const exportRows = filteredSupplies.map((item) => ({
    patientName: item.patientName,
    patientSource: item.patientSource,
    supplyType: item.supplyType,
    supplyName: item.supplyName,
    price: formatCurrency(item.price),
    notes: item.notes || "لا يوجد",
    createdAt: formatExportDate(item.createdAt),
  }));

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("supplies-report.xlsx", [
      {
        name: "المستلزمات",
        rows: exportRows.map((item) => ({
          "اسم المريض": item.patientName,
          "المصدر": item.patientSource,
          "النوع": item.supplyType,
          "المستلزم": item.supplyName,
          "السعر": item.price,
          "ملاحظات": item.notes,
          "التاريخ": item.createdAt,
        })),
      },
    ]);

    toast.success("تم تصدير المستلزمات", "تم إنشاء ملف Excel بالمستلزمات الطبية الحالية.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "تقرير المستلزمات الطبية",
      fileName: "supplies-report",
      filtersLabel:
        [
          search.trim() ? `بحث: ${search.trim()}` : null,
          filter !== "all" ? `النوع: ${filter}` : null,
        ]
          .filter(Boolean)
          .join(" - ") || "كل السجلات",
      stats: [
        { label: "عدد السجلات", value: filteredSupplies.length.toString() },
        {
          label: "إجمالي التكلفة",
          value: formatCurrency(
            filteredSupplies.reduce((sum, item) => sum + item.price, 0),
          ),
        },
      ],
      columns: [
        { key: "patientName", label: "اسم المريض" },
        { key: "patientSource", label: "المصدر" },
        { key: "supplyType", label: "النوع" },
        { key: "supplyName", label: "المستلزم" },
        { key: "price", label: "السعر" },
        { key: "notes", label: "ملاحظات" },
        { key: "createdAt", label: "التاريخ" },
      ],
      rows: exportRows,
      note: "تقرير المستلزمات الطبية مخصص للطباعة والأرشفة والمتابعة التشغيلية.",
    });

    toast.success("تم تجهيز PDF", "فتح النظام نسخة جاهزة للطباعة والحفظ كملف PDF.");
  };

  const changeForm = (field: keyof MedicalSupplyFormValues, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const saveSupply = async () => {
    if (!form.patientName || !form.supplyType || !form.supplyName) {
      toast.error("بيانات المستلزم ناقصة", "أدخل اسم المريض ونوع المستلزم واسم المستلزم.");
      return;
    }

    setIsSubmitting(true);

    const selectedPatient = patientOptions.find(
      (item) => item.name === form.patientName,
    );

    const record: MedicalSupplyRecord = {
      id: editingId ?? Date.now(),
      patientName: form.patientName.trim(),
      patientSource: selectedPatient?.source ?? form.patientSource,
      supplyType: form.supplyType,
      supplyName: form.supplyName.trim(),
      price: Number(form.price || 0),
      notes: form.notes.trim(),
      createdAt:
        editingId !== null
          ? supplies.find((item) => item.id === editingId)?.createdAt ??
            new Date().toISOString()
          : new Date().toISOString(),
    };

    if (editingId !== null) {
      try {
        const updatedRecord = await updateRecord(editingId, record as unknown as Record<string, unknown>);
        addAuditEntry({
          action: "تعديل",
          module: "المستلزمات الطبية",
          entityId: updatedRecord.id,
          entityName: updatedRecord.patientName,
          actor: user,
          details: `تعديل مستلزم طبي: ${updatedRecord.supplyName}.`,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "تعذر تعديل المستلزم الطبي.";
        setErrorMessage(message);
        toast.error("فشل تعديل المستلزم", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("تم تعديل المستلزم", `تم تحديث ${record.supplyName} بنجاح.`);
    } else {
      try {
        const createPayload = Object.fromEntries(
          Object.entries(record).filter(([key]) => key !== "id"),
        ) as Omit<MedicalSupplyRecord, "id">;
        const createdRecord = await createRecord(createPayload);
        addAuditEntry({
          action: "إضافة",
          module: "المستلزمات الطبية",
          entityId: createdRecord.id,
          entityName: createdRecord.patientName,
          actor: user,
          details: `إضافة مستلزم طبي: ${createdRecord.supplyName}.`,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "تعذر إضافة المستلزم الطبي.";
        setErrorMessage(message);
        toast.error("فشل إضافة المستلزم", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("تمت إضافة المستلزم", `تم حفظ ${record.supplyName} في قاعدة البيانات.`);
    }

    setErrorMessage("");
    setIsSubmitting(false);
    resetForm();
  };

  const editSupply = (item: MedicalSupplyRecord) => {
    setEditingId(item.id);
    setForm({
      patientName: item.patientName,
      patientSource: item.patientSource,
      supplyType: item.supplyType,
      supplyName: item.supplyName,
      price: String(item.price),
      notes: item.notes,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const requestRemoveSupply = (id: number) => {
    setPendingDeleteId(id);
  };

  const removeSupply = async () => {
    if (pendingDeleteId === null) {
      return;
    }

    const id = pendingDeleteId;
    const deletedSupply = supplies.find((item) => item.id === id);

    setActiveDeleteId(id);
    try {
      await deleteRecord(id);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "تعذر حذف المستلزم الطبي.";
      setErrorMessage(message);
      toast.error("فشل حذف المستلزم", message);
      setPendingDeleteId(null);
      setActiveDeleteId(null);
      return;
    }
    addAuditEntry({
      action: "حذف",
      module: "المستلزمات الطبية",
      entityId: id,
      entityName: deletedSupply?.patientName,
      actor: user,
      details: `حذف مستلزم طبي بعد التأكيد: ${deletedSupply?.supplyName ?? "غير محدد"}.`,
    });
    if (editingId === id) {
      resetForm();
    }
    setPendingDeleteId(null);
    setActiveDeleteId(null);
    toast.success("تم حذف المستلزم", `تم حذف ${deletedSupply?.supplyName ?? "المستلزم"} بنجاح.`);
  };

  return (
    <ProtectedPage section="supplies">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="glass-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">
              المستلزمات الطبية
            </p>
            <h1 className="mt-2 text-3xl font-black">
              إدارة الأجهزة والأدوات الجراحية والعمليات
            </h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              وحدة مستقلة عن الصيدلية لتوثيق الأجهزة والمستلزمات والعمليات،
              وربط تكلفتها بالحالات أو السجناء وإدخالها ضمن المالية والتقارير.
            </p>
          </section>

          <SuppliesStats supplies={supplies} />

          {errorMessage ? (
            <div className="glass-panel rounded-[2rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="جاري تحميل المستلزمات الطبية..." /> : null}

          <SupplyForm
            form={form}
            editingId={editingId}
            isSubmitting={isSubmitting}
            patientOptions={patientOptions}
            onChange={changeForm}
            onSave={saveSupply}
            onReset={resetForm}
          />

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">
                  سجل المستلزمات
                </p>
                <h2 className="text-2xl font-black">بحث وفلترة</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions
                  onExportPdf={handleExportPdf}
                  onExportExcel={handleExportExcel}
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="بحث باسم المريض أو المستلزم أو الملاحظات"
                  className={fieldClass}
                />
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className={fieldClass}
                >
                  <option value="all">كل الأنواع</option>
                  <option value="جهاز">أجهزة</option>
                  <option value="أداة جراحية">أدوات جراحية</option>
                  <option value="عملية">عمليات</option>
                </select>
              </div>
            </div>
            <div className="mt-6">
              {isReady && filteredSupplies.length === 0 ? (
                <EmptyState
                  title="لا توجد مستلزمات مطابقة"
                  description="جرّب تغيير الفلترة أو أضف مستلزمًا طبيًا جديدًا."
                />
              ) : (
                <SuppliesTable
                  supplies={filteredSupplies}
                  onEdit={editSupply}
                  onDelete={requestRemoveSupply}
                />
              )}
              {activeDeleteId ? (
                <p className="mt-3 text-sm font-bold text-amber-300">جاري حذف المستلزم المحدد...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="تأكيد حذف المستلزم"
        description="سيتم حذف هذا السجل من المستلزمات الطبية بعد التأكيد."
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        tone="danger"
        onCancel={() => {
          setPendingDeleteId(null);
          toast.info("تم إلغاء الحذف", "بقي سجل المستلزم الطبي بدون تغيير.");
        }}
        onConfirm={() => void removeSupply()}
      />
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60";

