"use client";

import { useMemo, useState } from "react";
import AttachmentsManager from "@/components/attachments/attachments-manager";
import CaseForm from "@/components/cases/case-form";
import CasesStats from "@/components/cases/cases-stats";
import CasesTable from "@/components/cases/cases-table";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import ExportActions from "@/components/shared/export-actions";
import PaginationControls from "@/components/shared/pagination-controls";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import { useCasesData } from "@/hooks/use-system-data";
import { addAuditEntry } from "@/lib/audit";
import { formatCurrency, getCaseFinancialStatus } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { CaseFormValues, CaseRecord } from "@/types/case";

const emptyForm: CaseFormValues = {
  name: "",
  caseType: "",
  hospital: "",
  branch: "",
  diagnosis: "",
  approvedType: "",
  approvedAmount: "",
  usedAmount: "",
  notes: "",
  profileImageUrl: "",
  beneficiaryStatus: "نشط",
  deathDate: "",
  deathNotes: "",
  isPrisoner: false,
  prisonName: "",
  prisonCity: "",
  authority: "",
};

export default function CasesPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { records: cases, createRecord, updateRecord, deleteRecord, isReady } = useCasesData();
  const { records: caseAttachments } = useAttachmentsData("case");
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CaseFormValues>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDeleteId, setActiveDeleteId] = useState<number | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const attachmentCounts = useMemo(
    () =>
      caseAttachments.reduce<Record<number, number>>((accumulator, attachment) => {
        accumulator[attachment.entityId] = (accumulator[attachment.entityId] ?? 0) + 1;
        return accumulator;
      }, {}),
    [caseAttachments],
  );

  const filteredCases = useMemo(() => {
    if (!debouncedSearch.trim()) {
      return cases;
    }

    const query = debouncedSearch.trim().toLowerCase();
    return cases.filter((item) =>
      [
        item.name,
        item.caseType,
        item.hospital,
        item.branch,
        item.diagnosis,
        item.notes,
        item.beneficiaryStatus,
        item.prisonInfo?.prisonName ?? "",
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [cases, debouncedSearch]);
  const casesPagination = usePagination(filteredCases, 8);

  const exportRows = filteredCases.map((item) => ({
    name: item.name,
    caseType: item.caseType,
    beneficiaryStatus: item.beneficiaryStatus,
    hospital: item.hospital,
    branch: item.branch,
    approvedAmount:
      item.approvedType === "اعتماد مفتوح" ? "مفتوح" : formatCurrency(item.approvedAmount),
    usedAmount: formatCurrency(item.usedAmount),
    status: getCaseFinancialStatus(item),
  }));

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("cases-report.xlsx", [
      {
        name: "الحالات",
        rows: exportRows.map((item) => ({
          الاسم: item.name,
          النوع: item.caseType,
          "حالة المستفيد": item.beneficiaryStatus,
          المستشفى: item.hospital,
          المحافظة: item.branch,
          الاعتماد: item.approvedAmount,
          المصروف: item.usedAmount,
          "الحالة المالية": item.status,
        })),
      },
    ]);

    toast.success("تم تصدير الحالات", "تم إنشاء ملف Excel بالحالات المعروضة حاليًا.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "تقرير الحالات",
      fileName: "cases-report",
      filtersLabel: search.trim() ? `بحث: ${search.trim()}` : "كل الحالات",
      stats: [
        { label: "عدد الحالات", value: filteredCases.length.toString() },
        {
          label: "إجمالي الاعتماد",
          value: formatCurrency(filteredCases.reduce((sum, item) => sum + item.approvedAmount, 0)),
        },
        {
          label: "إجمالي المصروف",
          value: formatCurrency(filteredCases.reduce((sum, item) => sum + item.usedAmount, 0)),
        },
      ],
      columns: [
        { key: "name", label: "الاسم" },
        { key: "caseType", label: "النوع" },
        { key: "beneficiaryStatus", label: "حالة المستفيد" },
        { key: "hospital", label: "المستشفى" },
        { key: "branch", label: "المحافظة" },
        { key: "approvedAmount", label: "الاعتماد" },
        { key: "usedAmount", label: "المصروف" },
        { key: "status", label: "الحالة المالية" },
      ],
      rows: exportRows,
      note: "تقرير الحالات مخصص للطباعة والمتابعة الإدارية.",
    });

    toast.success("تم تجهيز PDF", "فتح النظام نسخة جاهزة للطباعة والحفظ.");
  };

  const handleChange = (field: keyof CaseFormValues, value: string | boolean) => {
    setForm((previous) => {
      const next = { ...previous, [field]: value };

      if (field === "approvedType" && value === "اعتماد مفتوح") {
        next.approvedAmount = "";
      }

      if (field === "beneficiaryStatus" && value !== "متوفى") {
        next.deathDate = "";
        next.deathNotes = "";
      }

      if (field === "isPrisoner" && value === false) {
        next.prisonName = "";
        next.prisonCity = "";
        next.authority = "";
      }

      return next;
    });
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSave = async () => {
    if (!form.name || !form.caseType || !form.hospital || !form.approvedType || !form.beneficiaryStatus) {
      toast.error("الحقول الأساسية ناقصة", "أكمل الاسم والنوع والمستشفى ونوع الاعتماد وحالة المستفيد.");
      return;
    }

    if (form.isPrisoner && (!form.prisonName || !form.prisonCity || !form.authority)) {
      toast.error("بيانات السجن مطلوبة", "أدخل اسم السجن والمدينة والجهة المسؤولة.");
      return;
    }

    setIsSubmitting(true);

    const newRecord: Omit<CaseRecord, "id"> = {
      name: form.name.trim(),
      caseType: form.caseType,
      hospital: form.hospital.trim(),
      branch: form.branch.trim(),
      diagnosis: form.diagnosis.trim(),
      approvedType: form.approvedType,
      approvedAmount: form.approvedType === "اعتماد مفتوح" ? 0 : Number(form.approvedAmount || 0),
      usedAmount: Number(form.usedAmount || 0),
      notes: form.notes.trim(),
      profileImageUrl: form.profileImageUrl || null,
      beneficiaryStatus: form.beneficiaryStatus,
      deathDate: form.deathDate || null,
      deathNotes: form.deathNotes.trim() || null,
      isPrisoner: form.isPrisoner,
      prisonInfo: form.isPrisoner
        ? {
            prisonName: form.prisonName.trim(),
            prisonCity: form.prisonCity.trim(),
            authority: form.authority.trim(),
          }
        : undefined,
      createdAt:
        editingId !== null
          ? cases.find((item) => item.id === editingId)?.createdAt ?? new Date().toISOString()
          : new Date().toISOString(),
    };

    try {
      if (editingId !== null) {
        const updatedRecord = await updateRecord(editingId, {
          ...newRecord,
          id: editingId,
        });
        addAuditEntry({
          action: "تعديل",
          module: "الحالات",
          entityId: updatedRecord.id,
          entityName: updatedRecord.name,
          actor: user,
          details: "تعديل بيانات حالة عامة.",
        });
        toast.success("تم تعديل الحالة", `تم تحديث ملف ${newRecord.name} بنجاح.`);
      } else {
        const createdRecord = await createRecord(newRecord);
        addAuditEntry({
          action: "إضافة",
          module: "الحالات",
          entityId: createdRecord.id,
          entityName: createdRecord.name,
          actor: user,
          details: "إضافة حالة عامة جديدة.",
        });
        toast.success("تمت إضافة الحالة", `تم حفظ ${newRecord.name} في قاعدة البيانات.`);
      }

      setErrorMessage("");
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حفظ الحالة.";
      setErrorMessage(message);
      toast.error("فشل حفظ الحالة", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const deletedCase = cases.find((item) => item.id === id);
    const accepted = window.confirm("هل تريد حذف هذه الحالة من السجل؟");
    if (!accepted) {
      toast.info("تم إلغاء الحذف", "بقيت الحالة كما هي بدون أي تعديل.");
      return;
    }

    setActiveDeleteId(id);
    try {
      await deleteRecord(id);
      addAuditEntry({
        action: "حذف",
        module: "الحالات",
        entityId: id,
        entityName: deletedCase?.name,
        actor: user,
        details: "حذف حالة بعد التأكيد.",
      });
      if (editingId === id) {
        resetForm();
      }
      toast.success("تم حذف الحالة", `تم حذف ${deletedCase?.name ?? "الحالة"} بنجاح.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف الحالة.";
      setErrorMessage(message);
      toast.error("فشل حذف الحالة", message);
    } finally {
      setActiveDeleteId(null);
    }
  };

  const handleEdit = (item: CaseRecord) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      caseType: item.caseType,
      hospital: item.hospital,
      branch: item.branch,
      diagnosis: item.diagnosis,
      approvedType: item.approvedType,
      approvedAmount: item.approvedAmount ? String(item.approvedAmount) : "",
      usedAmount: String(item.usedAmount),
      notes: item.notes,
      profileImageUrl: item.profileImageUrl ?? "",
      beneficiaryStatus: item.beneficiaryStatus,
      deathDate: item.deathDate?.slice(0, 10) ?? "",
      deathNotes: item.deathNotes ?? "",
      isPrisoner: item.isPrisoner,
      prisonName: item.prisonInfo?.prisonName ?? "",
      prisonCity: item.prisonInfo?.prisonCity ?? "",
      authority: item.prisonInfo?.authority ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <p className="text-sm font-semibold text-emerald-300">وحدة الحالات</p>
            <h1 className="mt-2 text-3xl font-black text-white">إدارة الحالات العامة والوفيات والاعتمادات</h1>
            <p className="mt-3 max-w-4xl leading-8 text-slate-300">
              تدعم هذه الصفحة الآن حالة المستفيد، والوفاة، والاعتماد المفتوح أو الجزئي أو اليومي، بينما تعرض صفحة التفاصيل سجل الاعتمادات والمصروفات والتقارير اليومية وتسوية الوفاة.
            </p>
          </section>

          <CasesStats cases={cases} />

          {errorMessage ? (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="جارٍ تحميل الحالات من قاعدة البيانات..." /> : null}

          <CaseForm
            form={form}
            editingId={editingId}
            isSubmitting={isSubmitting}
            onChange={handleChange}
            onSave={handleSave}
            onReset={resetForm}
          />

          <AttachmentsManager
            entityType="case"
            title="رفع تقارير طبية وصور المرضى"
            description="اربط صور المرضى وتقارير PDF والمرفقات الطبية مباشرة بملف الحالة العامة."
            targets={cases.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.caseType} - ${item.hospital}`,
            }))}
          />

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-300">سجل الحالات</p>
                <h2 className="text-2xl font-bold text-white">البحث والمتابعة</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-3xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
                <div className="w-full lg:max-w-md">
                  <label className="mb-2 block text-sm font-semibold text-slate-200">بحث سريع</label>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="ابحث بالاسم أو المستشفى أو الفرع أو السجن"
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6">
              {isReady && filteredCases.length === 0 ? (
                <EmptyState
                  title="لا توجد حالات مطابقة"
                  description="جرّب تغيير كلمة البحث أو أضف حالة جديدة لتظهر في الجدول."
                />
              ) : (
                <CasesTable
                  cases={casesPagination.paginatedItems}
                  attachmentCounts={attachmentCounts}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              )}
              <PaginationControls
                page={casesPagination.page}
                totalPages={casesPagination.totalPages}
                totalItems={casesPagination.totalItems}
                rangeStart={casesPagination.rangeStart}
                rangeEnd={casesPagination.rangeEnd}
                onPageChange={casesPagination.setPage}
                onNext={casesPagination.nextPage}
                onPrevious={casesPagination.previousPage}
              />
              {activeDeleteId ? (
                <p className="mt-3 text-sm font-bold text-amber-300">جارٍ حذف السجل المحدد...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </ProtectedPage>
  );
}
