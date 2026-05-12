"use client";

import { useEffect, useMemo, useState } from "react";
import AttachmentsManager from "@/components/attachments/attachments-manager";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import PrisonerForm from "@/components/prisoners/prisoner-form";
import PrisonersStats from "@/components/prisoners/prisoners-stats";
import PrisonersTable from "@/components/prisoners/prisoners-table";
import ExportActions from "@/components/shared/export-actions";
import PaginationControls from "@/components/shared/pagination-controls";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { addAuditEntry } from "@/lib/audit";
import { createPrisoner, deletePrisoner, fetchPrisonersList, updatePrisoner } from "@/lib/api-client";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";
import { getPrisonerFinancialStatus } from "@/lib/prisoners";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { PrisonerFormValues, PrisonerRecord } from "@/types/prisoner";

type PrisonersListPayload =
  | PrisonerRecord[]
  | {
      data?: PrisonerRecord[];
      meta?: {
        page?: number;
        total?: number;
        totalPages?: number;
        limit?: number;
        count?: number;
        stats?: {
          totalPrisoners?: number;
          referredToSanaaCount?: number;
          nearingEndCount?: number;
          endedCount?: number;
        };
      };
    };

const emptyForm: PrisonerFormValues = {
  name: "",
  profileImageUrl: "",
  prisonerNumber: "",
  prisonName: "",
  prisonCity: "",
  authority: "",
  treatmentReason: "",
  hospital: "",
  diagnosis: "",
  referredToSanaa: false,
  approvedType: "",
  approvedAmount: "",
  usedAmount: "",
  notes: "",
};

export default function PrisonersPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { records: prisonerAttachments } = useAttachmentsData("prisoner");
  const [prisoners, setPrisoners] = useState<PrisonerRecord[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [form, setForm] = useState<PrisonerFormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDeleteId, setActiveDeleteId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
    limit: 24,
    count: 0,
  });
  const [stats, setStats] = useState({
    totalPrisoners: 0,
    referredToSanaaCount: 0,
    nearingEndCount: 0,
    endedCount: 0,
  });
  const debouncedSearch = useDebouncedValue(search, 260);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filter]);

  useEffect(() => {
    let active = true;

    const loadPrisoners = async () => {
      setIsReady(false);
      setErrorMessage("");

      try {
        const payload = (await fetchPrisonersList({
          q: debouncedSearch.trim() || undefined,
          status: filter !== "all" ? filter : undefined,
          page,
          take: 12,
        })) as PrisonersListPayload;

        if (!active) {
          return;
        }

        const nextPrisoners = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.data)
            ? payload.data
            : [];

        setPrisoners(nextPrisoners);
        if (Array.isArray(payload)) {
          setPagination({
            page,
            total: nextPrisoners.length,
            totalPages: 1,
            limit: nextPrisoners.length || 8,
            count: nextPrisoners.length,
          });
        } else {
          setPagination({
            page: payload.meta?.page ?? page,
            total: payload.meta?.total ?? nextPrisoners.length,
            totalPages: payload.meta?.totalPages ?? 1,
            limit: payload.meta?.limit ?? 8,
            count: payload.meta?.count ?? nextPrisoners.length,
          });
          setStats({
            totalPrisoners: payload.meta?.stats?.totalPrisoners ?? 0,
            referredToSanaaCount: payload.meta?.stats?.referredToSanaaCount ?? 0,
            nearingEndCount: payload.meta?.stats?.nearingEndCount ?? 0,
            endedCount: payload.meta?.stats?.endedCount ?? 0,
          });
        }
      } catch (error) {
        if (!active) {
          return;
        }
        setPrisoners([]);
        setPagination({
          page: 1,
            total: 0,
            totalPages: 1,
            limit: 12,
            count: 0,
          });
        setErrorMessage(
          error instanceof Error ? error.message : "تعذر تحميل السجناء حاليًا. يرجى المحاولة بعد لحظات.",
        );
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    };

    void loadPrisoners();

    return () => {
      active = false;
    };
  }, [debouncedSearch, filter, page, reloadToken]);

  const attachmentCounts = useMemo(() => {
    return prisonerAttachments.reduce<Record<number, number>>((accumulator, attachment) => {
      accumulator[attachment.entityId] = (accumulator[attachment.entityId] ?? 0) + 1;
      return accumulator;
    }, {});
  }, [prisonerAttachments]);

  const exportRows = prisoners.map((item) => ({
    name: item.name,
    prisonName: item.prisonName,
    prisonCity: item.prisonCity,
    authority: item.authority,
    hospital: item.hospital,
    approvedAmount:
      item.approvedType.includes("مفتوح") ? "مفتوح" : formatCurrency(item.approvedAmount),
    status: getPrisonerFinancialStatus(item),
  }));

  const filterLabels = [
    search.trim() ? `بحث: ${search.trim()}` : null,
    filter !== "all" ? `فلتر: ${filter}` : null,
  ]
    .filter(Boolean)
    .join(" - ");

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("prisoners-report.xlsx", [
      {
        name: "السجناء",
        rows: exportRows.map((item) => ({
          "الاسم": item.name,
          "السجن": item.prisonName,
          "المحافظة": item.prisonCity,
          "الجهة": item.authority,
          "المستشفى": item.hospital,
          "الاعتماد": item.approvedAmount,
          "الحالة": item.status,
        })),
      },
    ]);

    toast.success("تم تصدير السجناء", "تم إنشاء ملف Excel بالسجلات المعروضة حاليًا.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "تقرير السجناء الخارجين للعلاج",
      fileName: "prisoners-report",
      filtersLabel: filterLabels || "كل السجناء",
      stats: [
        { label: "عدد السجناء", value: String(pagination.total) },
        { label: "المحولون إلى صنعاء", value: String(stats.referredToSanaaCount) },
        {
          label: "إجمالي المصروف",
          value: formatCurrency(prisoners.reduce((sum, item) => sum + item.usedAmount, 0)),
        },
      ],
      columns: [
        { key: "name", label: "الاسم" },
        { key: "prisonName", label: "السجن" },
        { key: "prisonCity", label: "المحافظة" },
        { key: "authority", label: "الجهة" },
        { key: "hospital", label: "المستشفى" },
        { key: "approvedAmount", label: "الاعتماد" },
        { key: "status", label: "الحالة" },
      ],
      rows: exportRows,
      note: "تقرير السجناء يستخدم للمتابعة الطبية والإدارية والأرشفة الرسمية.",
    });

    toast.success("تم تجهيز PDF", "فتح النظام نسخة جاهزة للطباعة والحفظ كملف PDF.");
  };

  const handleChange = (field: keyof PrisonerFormValues, value: string | boolean) => {
    setForm((previous) => {
      const next = { ...previous, [field]: value };
      if (field === "approvedType" && value === "اعتماد مفتوح") {
        next.approvedAmount = "";
      }
      return next;
    });
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const savePrisoner = async () => {
    if (!form.name || !form.prisonName || !form.authority || !form.approvedType) {
      toast.error("الحقول الأساسية ناقصة", "أدخل اسم السجين والسجن والجهة المسؤولة ونوع الاعتماد.");
      return;
    }

    setIsSubmitting(true);

    const payload = {
      name: form.name.trim(),
      prisonerNumber: form.prisonerNumber.trim(),
      prisonName: form.prisonName.trim(),
      prisonCity: form.prisonCity.trim(),
      authority: form.authority.trim(),
      treatmentReason: form.treatmentReason.trim(),
      hospital: form.hospital.trim(),
      diagnosis: form.diagnosis.trim(),
      referredToSanaa: form.referredToSanaa,
      approvedType: form.approvedType,
      approvedAmount: form.approvedType === "اعتماد مفتوح" ? 0 : Number(form.approvedAmount || 0),
      usedAmount: Number(form.usedAmount || 0),
      notes: form.notes.trim(),
      profileImageUrl: form.profileImageUrl || null,
    };

    try {
      if (editingId !== null) {
        const updatedRecord = await updatePrisoner(editingId, payload);
        addAuditEntry({
          action: "تعديل",
          module: "السجناء",
          entityId: updatedRecord.id,
          entityName: updatedRecord.name,
          actor: user,
          details: "تعديل بيانات سجين خارج للعلاج.",
        });
        toast.success("تم تعديل السجين", `تم تحديث ملف ${updatedRecord.name} بنجاح.`);
      } else {
        const createdRecord = await createPrisoner(payload);
        addAuditEntry({
          action: "إضافة",
          module: "السجناء",
          entityId: createdRecord.id,
          entityName: createdRecord.name,
          actor: user,
          details: "إضافة سجين خارج للعلاج.",
        });
        toast.success("تمت إضافة السجين", `تم حفظ ${createdRecord.name} في قاعدة البيانات.`);
      }

      setErrorMessage("");
      setReloadToken((current) => current + 1);
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حفظ بيانات السجين.";
      setErrorMessage(message);
      toast.error("فشل حفظ السجين", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const editPrisoner = (item: PrisonerRecord) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      profileImageUrl: item.profileImageUrl ?? "",
      prisonerNumber: item.prisonerNumber,
      prisonName: item.prisonName,
      prisonCity: item.prisonCity,
      authority: item.authority,
      treatmentReason: item.treatmentReason,
      hospital: item.hospital,
      diagnosis: item.diagnosis,
      referredToSanaa: item.referredToSanaa,
      approvedType: item.approvedType,
      approvedAmount: item.approvedAmount ? String(item.approvedAmount) : "",
      usedAmount: String(item.usedAmount),
      notes: item.notes,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const requestRemovePrisoner = (id: number) => {
    setPendingDeleteId(id);
  };

  const removePrisoner = async () => {
    if (pendingDeleteId === null) {
      return;
    }

    const id = pendingDeleteId;
    const deletedPrisoner = prisoners.find((item) => item.id === id);
    setActiveDeleteId(id);

    try {
      await deletePrisoner(id);
      addAuditEntry({
        action: "حذف",
        module: "السجناء",
        entityId: id,
        entityName: deletedPrisoner?.name,
        actor: user,
        details: "حذف سجين من قائمة السجناء بعد التأكيد.",
      });
      if (editingId === id) {
        resetForm();
      }
      setPendingDeleteId(null);
      setReloadToken((current) => current + 1);
      toast.success("تم حذف السجين", `تم حذف ${deletedPrisoner?.name ?? "السجين"} بنجاح.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف السجين.";
      setErrorMessage(message);
      toast.error("فشل حذف السجين", message);
    } finally {
      setPendingDeleteId(null);
      setActiveDeleteId(null);
    }
  };

  return (
    <ProtectedPage section="prisoners">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="glass-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">وحدة السجناء</p>
            <h1 className="mt-2 text-3xl font-black">إدارة السجناء الخارجين للعلاج</h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              وحدة مستقلة عن الحالات العامة لإدارة بيانات السجين، السجن، الجهة المسؤولة، سبب
              الخروج للعلاج، التحويل إلى صنعاء، والاعتماد المالي.
            </p>
          </section>

          <PrisonersStats prisoners={prisoners} totals={stats} />

          {errorMessage ? (
            <div className="glass-panel rounded-[2rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="جاري تحميل سجلات السجناء..." /> : null}

          <PrisonerForm
            form={form}
            editingId={editingId}
            isSubmitting={isSubmitting}
            onChange={handleChange}
            onSave={savePrisoner}
            onReset={resetForm}
          />

          <AttachmentsManager
            entityType="prisoner"
            title="رفع صور السجناء والتقارير العلاجية"
            description="اربط صور السجين والتقارير الطبية وملفات PDF مباشرة بملفه العلاجي."
            targets={prisoners.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.prisonName} - ${item.hospital}`,
            }))}
          />

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">سجل السجناء</p>
                <h2 className="text-2xl font-black">بحث وفلترة ومتابعة</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="بحث بالاسم أو رقم السجين أو رقم الملف أو التشخيص أو المستشفى"
                  className={fieldClass}
                />
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className={fieldClass}
                >
                  <option value="all">كل السجناء</option>
                  <option value="sanaa">المحولون إلى صنعاء</option>
                  <option value="soon">قارب على الانتهاء</option>
                  <option value="ended">منتهي الاعتماد</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm">
              <p className="text-[var(--text-muted)]">
                {search.trim() ? `نتائج البحث عن: ${search.trim()}` : "عرض جميع السجناء حسب الفلتر الحالي"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1 font-bold text-[var(--text-primary)]">
                  الإجمالي: {pagination.total}
                </span>
                <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1 font-bold text-[var(--text-primary)]">
                  الصفحة: {pagination.page}/{pagination.totalPages}
                </span>
              </div>
            </div>

            <div className="mt-6">
              {isReady && prisoners.length === 0 ? (
                <EmptyState
                  title="لا توجد سجلات سجناء"
                  description="جرّب تغيير الفلترة أو أضف سجينًا جديدًا ليظهر هنا."
                />
              ) : (
                <PrisonersTable
                  prisoners={prisoners}
                  attachmentCounts={attachmentCounts}
                  onEdit={editPrisoner}
                  onDelete={requestRemovePrisoner}
                />
              )}
              <PaginationControls
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                rangeStart={pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}
                rangeEnd={Math.min(pagination.page * pagination.limit, pagination.total)}
                onPageChange={setPage}
                onNext={() => setPage((current) => Math.min(current + 1, pagination.totalPages))}
                onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
              />
              {activeDeleteId ? (
                <p className="mt-3 text-sm font-bold text-amber-300">جاري حذف السجل المحدد...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="تأكيد حذف السجين"
        description="سيتم حذف هذا السجين من السجلات الحالية بعد التأكيد النهائي."
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        tone="danger"
        onCancel={() => {
          setPendingDeleteId(null);
          toast.info("تم إلغاء الحذف", "بقي سجل السجين بدون أي تغيير.");
        }}
        onConfirm={() => void removePrisoner()}
      />
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60";
