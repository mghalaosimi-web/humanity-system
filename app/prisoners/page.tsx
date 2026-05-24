"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AttachmentsManager from "@/components/attachments/attachments-manager";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import PrisonerForm from "@/components/prisoners/prisoner-form";
import PrisonersStats from "@/components/prisoners/prisoners-stats";
import PrisonersTable from "@/components/prisoners/prisoners-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { createPrisoner, deletePrisoner, fetchPrisonersList, updatePrisoner } from "@/lib/api-client";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";
import { getPrisonerFinancialStatus } from "@/lib/prisoners";
import type { PrisonerFormValues, PrisonerRecord } from "@/types/prisoner";
import { normalizeArabicEncoding } from "@/lib/encoding";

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
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1, limit: 24, count: 0 });
  const [stats, setStats] = useState({ totalPrisoners: 0, referredToSanaaCount: 0, nearingEndCount: 0, endedCount: 0 });
  const debouncedSearch = useDebouncedValue(search, 260);

  const updateSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const updateFilter = useCallback((value: string) => {
    setFilter(value);
    setPage(1);
  }, []);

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

        if (!active) return;

        const nextPrisoners = Array.isArray(payload) ? payload : Array.isArray(payload.data) ? payload.data : [];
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
        if (!active) return;
        setPrisoners([]);
        setPagination({ page: 1, total: 0, totalPages: 1, limit: 12, count: 0 });
        setErrorMessage(error instanceof Error ? error.message : "تعذر تحميل السجناء حاليًا.");
      } finally {
        if (active) setIsReady(true);
      }
    };

    void loadPrisoners();
    return () => {
      active = false;
    };
  }, [debouncedSearch, filter, page, reloadToken]);

  const attachmentCounts = useMemo(
    () =>
      prisonerAttachments.reduce<Record<number, number>>((acc, att) => {
        acc[att.entityId] = (acc[att.entityId] ?? 0) + 1;
        return acc;
      }, {}),
    [prisonerAttachments],
  );

  const exportRows = useMemo(
    () =>
      prisoners.map((item) => ({
        name: item.name,
        prisonName: item.prisonName,
        prisonCity: item.prisonCity,
        authority: item.authority,
        hospital: item.hospital,
        approvedAmount: item.approvedType.includes("مفتوح") ? "مفتوح" : formatCurrency(item.approvedAmount),
        status: getPrisonerFinancialStatus(item),
      })),
    [prisoners],
  );

  const filterLabels = [search.trim() ? `بحث: ${search.trim()}` : null, filter !== "all" ? `فلتر: ${filter}` : null]
    .filter(Boolean)
    .join(" - ");

  const handleExportExcel = useCallback(async () => {
    await downloadExcelWorkbook("prisoners-report.xlsx", [
      {
        name: "السجناء",
        rows: exportRows.map((item) => ({
          الاسم: item.name,
          السجن: item.prisonName,
          المحافظة: item.prisonCity,
          الجهة: item.authority,
          المستشفى: item.hospital,
          الاعتماد: item.approvedAmount,
          الحالة: item.status,
        })),
      },
    ]);
    toast.success("تم التصدير بنجاح");
  }, [exportRows, toast]);

  const handleExportPdf = useCallback(() => {
    openPdfReport({
      title: "تقرير السجناء الخارجين للعلاج",
      fileName: "prisoners-report",
      filtersLabel: filterLabels || "الكل",
      stats: [
        { label: "عدد السجناء", value: String(pagination.total) },
        { label: "المحولون", value: String(stats.referredToSanaaCount) },
        { label: "الإجمالي", value: formatCurrency(prisoners.reduce((sum, item) => sum + item.usedAmount, 0)) },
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
      note: "تقرير السجناء يستخدم للمتابعة.",
    });
    toast.success("تم تجهيز PDF");
  }, [exportRows, filterLabels, pagination.total, stats.referredToSanaaCount, prisoners, toast]);

  const handleChange = (field: keyof PrisonerFormValues, value: string | boolean) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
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
      toast.error("حقول ناقصة");
      return;
    }

    setIsSubmitting(true);
    const payload = {
      ...form,
      name: form.name.trim(),
      prisonerNumber: form.prisonerNumber.trim(),
      prisonName: form.prisonName.trim(),
      prisonCity: form.prisonCity.trim(),
      authority: form.authority.trim(),
      treatmentReason: form.treatmentReason.trim(),
      hospital: form.hospital.trim(),
      diagnosis: form.diagnosis.trim(),
      approvedAmount: form.approvedType === "اعتماد مفتوح" ? 0 : Number(form.approvedAmount || 0),
      usedAmount: Number(form.usedAmount || 0),
      notes: form.notes.trim(),
      profileImageUrl: form.profileImageUrl || null,
    };

    try {
      if (editingId !== null) {
        await updatePrisoner(editingId, payload);
        toast.success("تم تعديل السجين");
      } else {
        await createPrisoner(payload);
        toast.success("تمت إضافة السجين");
      }
      setErrorMessage("");
      setReloadToken((current) => current + 1);
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حفظ السجين.";
      setErrorMessage(message);
      toast.error("خطأ", message);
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

  const requestRemovePrisoner = (id: number) => setPendingDeleteId(id);

  const removePrisoner = async () => {
    if (pendingDeleteId === null) return;

    const id = pendingDeleteId;
    setActiveDeleteId(id);

    try {
      await deletePrisoner(id);
      toast.success("تم الحذف");
      if (editingId === id) resetForm();
      setReloadToken((current) => current + 1);
    } catch {
      toast.error("خطأ بالحذف");
    } finally {
      setPendingDeleteId(null);
      setActiveDeleteId(null);
    }
  };

  return (
    <ProtectedPage section="prisoners">
      <div className="page-shell space-y-3">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">وحدة السجناء</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">
              إدارة بيانات السجناء الخارجين للعلاج والاعتمادات.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setShowFilters((current) => !current)}
              className="flex-1 justify-center rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black transition hover:border-[var(--accent)]/40 active:scale-95 lg:flex-none"
            >
              بحث وفلترة
            </button>
            <button
              onClick={() =>
                window.scrollTo({
                  top: document.getElementById("prisoner-form")?.offsetTop || 0,
                  behavior: "smooth",
                })
              }
              className="flex-1 justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 shadow-[0_4px_12px_var(--accent-ring)] active:scale-95 lg:flex-none"
            >
              إضافة سجين
            </button>
          </div>
        </section>

        <PrisonersStats prisoners={prisoners} totals={stats} />

        {errorMessage ? (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{errorMessage}</div>
        ) : null}

        <div className={`overflow-hidden transition-all ${showFilters ? "mb-2 max-h-[500px] opacity-100" : "mb-0 max-h-0 opacity-0 md:mb-2 md:max-h-[500px] md:opacity-100"}`}>
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-3">
            <SmartFilterBar
              searchQuery={search}
              onSearchChange={updateSearch}
              searchPlaceholder="ابحث بالاسم أو السجن أو الجهة"
              onExportPdf={handleExportPdf}
              onExportExcel={handleExportExcel}
              filters={[
                {
                  key: "status",
                  label: "الحالة",
                  value: filter,
                  onChange: updateFilter,
                  options: [
                    { value: "sanaa", label: "محول لصنعاء" },
                    { value: "soon", label: "قارب على الانتهاء" },
                    { value: "ended", label: "منتهي الاعتماد" },
                  ],
                },
              ]}
            />
          </div>
        </div>

        {!isReady ? <LoadingBlock label="جارٍ تحميل السجلات..." /> : null}

        <div className="space-y-3">
          {isReady && prisoners.length === 0 ? (
            <EmptyState title="لا يوجد سجناء" description="جرّب تغيير الفلاتر أو إضافة سجل جديد." />
          ) : (
            <>
              <div className="hidden overflow-hidden glass-panel lg:block">
                <PrisonersTable
                  prisoners={prisoners}
                  attachmentCounts={attachmentCounts}
                  onEdit={editPrisoner}
                  onDelete={requestRemovePrisoner}
                />
              </div>

              <div className="grid gap-2 lg:hidden">
                {prisoners.map((item) => (
                  <MobileListCard
                    key={item.id}
                    title={normalizeArabicEncoding(item.name)}
                    subtitle={[normalizeArabicEncoding(item.prisonName), normalizeArabicEncoding(item.hospital)].filter(Boolean).join(" • ")}
                    meta={getPrisonerFinancialStatus(item)}
                    statusBadge={
                      <span className="rounded-md border border-[var(--border-color)] bg-[var(--surface-3)] px-1.5 py-0.5 text-[8px] font-black">
                        {item.approvedType.includes("مفتوح") ? "مفتوح" : formatCurrency(item.approvedAmount)}
                      </span>
                    }
                    primaryAction={
                      <button
                        onClick={() => editPrisoner(item)}
                        className="rounded-[0.85rem] bg-[var(--accent)] px-2.5 py-1.5 text-[9px] font-black text-slate-950 active:scale-95"
                      >
                        تعديل
                      </button>
                    }
                    details={
                      <div className="grid grid-cols-2 gap-2">
                        <InfoBlock label="المستشفى" value={normalizeArabicEncoding(item.hospital) || "-"} />
                        <InfoBlock label="المدينة" value={normalizeArabicEncoding(item.prisonCity) || "-"} />
                        <InfoBlock label="الجهة" value={normalizeArabicEncoding(item.authority) || "-"} />
                        <InfoBlock label="المصروف" value={formatCurrency(item.usedAmount)} />
                      </div>
                    }
                  />
                ))}
              </div>

            </>
          )}

          {isReady && prisoners.length > 0 ? (
            <div className="pt-2">
              <PaginationControls
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                rangeStart={(pagination.page - 1) * pagination.limit + 1}
                rangeEnd={Math.min(pagination.page * pagination.limit, pagination.total)}
                onPageChange={setPage}
                onNext={() => setPage((current) => Math.min(current + 1, pagination.totalPages))}
                onPrevious={() => setPage((current) => Math.max(current - 1, 1))}
              />
            </div>
          ) : null}
        </div>

        <div id="prisoner-form" className="pt-4">
          <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm" open={editingId !== null}>
            <summary className="flex cursor-pointer items-center justify-between p-3.5 marker:hidden">
              <span className="text-xs font-black text-[var(--text-primary)]">{editingId ? "تعديل سجين" : "إضافة سجين"}</span>
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3">
              <PrisonerForm
                form={form}
                editingId={editingId}
                isSubmitting={isSubmitting}
                onChange={handleChange}
                onSave={savePrisoner}
                onReset={resetForm}
              />
            </div>
          </details>
        </div>

        <div className="pt-2">
          <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm">
            <summary className="flex cursor-pointer items-center justify-between p-3.5 marker:hidden">
              <span className="text-xs font-black text-[var(--text-primary)]">المرفقات</span>
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3">
              <AttachmentsManager
                entityType="prisoner"
                title="صور وتقارير"
                description=""
                targets={prisoners.map((item) => ({ id: item.id, name: item.name, subtitle: item.prisonName }))}
              />
            </div>
          </details>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="تأكيد الحذف"
        description="سيتم الحذف نهائيًا."
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        tone="danger"
        loading={activeDeleteId !== null}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => void removePrisoner()}
      />
    </ProtectedPage>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-2.5 py-2">
      <p className="text-[9px] font-bold text-[var(--text-muted)]">{label}</p>
      <p className="mt-0.5 compact-clamp-1 text-[11px] font-black">{value}</p>
    </div>
  );
}
