"use client";

import { useMemo, useState } from "react";
import AttachmentsManager from "@/components/attachments/attachments-manager";
import CaseForm from "@/components/cases/case-form";
import CasesStats from "@/components/cases/cases-stats";
import CasesTable from "@/components/cases/cases-table";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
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
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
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
        name: "ط§ظ„ط­ط§ظ„ط§طھ",
        rows: exportRows.map((item) => ({
          "ط§ظ„ط§ط³ظ…": item.name,
          "ط§ظ„ظ†ظˆط¹": item.caseType,
          "ط­ط§ظ„ط© ط§ظ„ظ…ط³طھظپظٹط¯": item.beneficiaryStatus,
          "ط§ظ„ظ…ط³طھط´ظپظ‰": item.hospital,
          "ط§ظ„ظ…ط­ط§ظپط¸ط©": item.branch,
          "ط§ظ„ط§ط¹طھظ…ط§ط¯": item.approvedAmount,
          "ط§ظ„ظ…طµط±ظˆظپ": item.usedAmount,
          "ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ط§ظ„ظٹط©": item.status,
        })),
      },
    ]);

    toast.success("طھظ… طھطµط¯ظٹط± ط§ظ„ط­ط§ظ„ط§طھ", "طھظ… ط¥ظ†ط´ط§ط، ظ…ظ„ظپ Excel ط¨ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ظ…ط¹ط±ظˆط¶ط© ط­ط§ظ„ظٹظ‹ط§.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "طھظ‚ط±ظٹط± ط§ظ„ط­ط§ظ„ط§طھ",
      fileName: "cases-report",
      filtersLabel: search.trim() ? `ط¨ط­ط«: ${search.trim()}` : "ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ",
      stats: [
        { label: "ط¹ط¯ط¯ ط§ظ„ط­ط§ظ„ط§طھ", value: filteredCases.length.toString() },
        {
          label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯",
          value: formatCurrency(filteredCases.reduce((sum, item) => sum + item.approvedAmount, 0)),
        },
        {
          label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپ",
          value: formatCurrency(filteredCases.reduce((sum, item) => sum + item.usedAmount, 0)),
        },
      ],
      columns: [
        { key: "name", label: "ط§ظ„ط§ط³ظ…" },
        { key: "caseType", label: "ط§ظ„ظ†ظˆط¹" },
        { key: "beneficiaryStatus", label: "ط­ط§ظ„ط© ط§ظ„ظ…ط³طھظپظٹط¯" },
        { key: "hospital", label: "ط§ظ„ظ…ط³طھط´ظپظ‰" },
        { key: "branch", label: "ط§ظ„ظ…ط­ط§ظپط¸ط©" },
        { key: "approvedAmount", label: "ط§ظ„ط§ط¹طھظ…ط§ط¯" },
        { key: "usedAmount", label: "ط§ظ„ظ…طµط±ظˆظپ" },
        { key: "status", label: "ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ط§ظ„ظٹط©" },
      ],
      rows: exportRows,
      note: "طھظ‚ط±ظٹط± ط§ظ„ط­ط§ظ„ط§طھ ظ…ط®طµطµ ظ„ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ظ…طھط§ط¨ط¹ط© ط§ظ„ط¥ط¯ط§ط±ظٹط©.",
    });

    toast.success("طھظ… طھط¬ظ‡ظٹط² PDF", "ظپطھط­ ط§ظ„ظ†ط¸ط§ظ… ظ†ط³ط®ط© ط¬ط§ظ‡ط²ط© ظ„ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ط­ظپط¸.");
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
      toast.error("ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط³ط§ط³ظٹط© ظ†ط§ظ‚طµط©", "ط£ظƒظ…ظ„ ط§ظ„ط§ط³ظ… ظˆط§ظ„ظ†ظˆط¹ ظˆط§ظ„ظ…ط³طھط´ظپظ‰ ظˆظ†ظˆط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط­ط§ظ„ط© ط§ظ„ظ…ط³طھظپظٹط¯.");
      return;
    }

    if (form.isPrisoner && (!form.prisonName || !form.prisonCity || !form.authority)) {
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ط³ط¬ظ† ظ…ط·ظ„ظˆط¨ط©", "ط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ط³ط¬ظ† ظˆط§ظ„ظ…ط¯ظٹظ†ط© ظˆط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط³ط¤ظˆظ„ط©.");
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
          action: "طھط¹ط¯ظٹظ„",
          module: "ط§ظ„ط­ط§ظ„ط§طھ",
          entityId: updatedRecord.id,
          entityName: updatedRecord.name,
          actor: user,
          details: "طھط¹ط¯ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط­ط§ظ„ط© ط¹ط§ظ…ط©.",
        });
        toast.success("طھظ… طھط¹ط¯ظٹظ„ ط§ظ„ط­ط§ظ„ط©", `طھظ… طھط­ط¯ظٹط« ظ…ظ„ظپ ${newRecord.name} ط¨ظ†ط¬ط§ط­.`);
      } else {
        const createdRecord = await createRecord(newRecord);
        addAuditEntry({
          action: "ط¥ط¶ط§ظپط©",
          module: "ط§ظ„ط­ط§ظ„ط§طھ",
          entityId: createdRecord.id,
          entityName: createdRecord.name,
          actor: user,
          details: "ط¥ط¶ط§ظپط© ط­ط§ظ„ط© ط¹ط§ظ…ط© ط¬ط¯ظٹط¯ط©.",
        });
        toast.success("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ط­ط§ظ„ط©", `طھظ… ط­ظپط¸ ${newRecord.name} ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ.`);
      }

      setErrorMessage("");
      resetForm();
    } catch (error) {
      const message = error instanceof Error ? error.message : "طھط¹ط°ط± ط­ظپط¸ ط§ظ„ط­ط§ظ„ط©.";
      setErrorMessage(message);
      toast.error("ظپط´ظ„ ط­ظپط¸ ط§ظ„ط­ط§ظ„ط©", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestDelete = (id: number) => {
    setPendingDeleteId(id);
  };

  const handleDelete = async () => {
    if (pendingDeleteId === null) {
      return;
    }

    const id = pendingDeleteId;
    const deletedCase = cases.find((item) => item.id === id);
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
      setPendingDeleteId(null);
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
            <p className="text-sm font-semibold text-emerald-300">ظˆط­ط¯ط© ط§ظ„ط­ط§ظ„ط§طھ</p>
            <h1 className="mt-2 text-3xl font-black text-white">ط¥ط¯ط§ط±ط© ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط¹ط§ظ…ط© ظˆط§ظ„ظˆظپظٹط§طھ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ</h1>
            <p className="mt-3 max-w-4xl leading-8 text-slate-300">
              طھط¯ط¹ظ… ظ‡ط°ظ‡ ط§ظ„طµظپط­ط© ط§ظ„ط¢ظ† ط­ط§ظ„ط© ط§ظ„ظ…ط³طھظپظٹط¯طŒ ظˆط§ظ„ظˆظپط§ط©طŒ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظپطھظˆط­ ط£ظˆ ط§ظ„ط¬ط²ط¦ظٹ ط£ظˆ ط§ظ„ظٹظˆظ…ظٹطŒ ط¨ظٹظ†ظ…ط§ طھط¹ط±ط¶ طµظپط­ط© ط§ظ„طھظپط§طµظٹظ„ ط³ط¬ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ ظˆط§ظ„ظ…طµط±ظˆظپط§طھ ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظٹظˆظ…ظٹط© ظˆطھط³ظˆظٹط© ط§ظ„ظˆظپط§ط©.
            </p>
          </section>

          <CasesStats cases={cases} />

          {errorMessage ? (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط§ظ„ط­ط§ظ„ط§طھ ظ…ظ† ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ..." /> : null}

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
            title="ط±ظپط¹ طھظ‚ط§ط±ظٹط± ط·ط¨ظٹط© ظˆطµظˆط± ط§ظ„ظ…ط±ط¶ظ‰"
            description="ط§ط±ط¨ط· طµظˆط± ط§ظ„ظ…ط±ط¶ظ‰ ظˆطھظ‚ط§ط±ظٹط± PDF ظˆط§ظ„ظ…ط±ظپظ‚ط§طھ ط§ظ„ط·ط¨ظٹط© ظ…ط¨ط§ط´ط±ط© ط¨ظ…ظ„ظپ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط¹ط§ظ…ط©."
            targets={cases.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.caseType} - ${item.hospital}`,
            }))}
          />

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-300">ط³ط¬ظ„ ط§ظ„ط­ط§ظ„ط§طھ</p>
                <h2 className="text-2xl font-bold text-white">ط§ظ„ط¨ط­ط« ظˆط§ظ„ظ…طھط§ط¨ط¹ط©</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-3xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
                <div className="w-full lg:max-w-md">
                  <label className="mb-2 block text-sm font-semibold text-slate-200">ط¨ط­ط« ط³ط±ظٹط¹</label>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="ط§ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„ظ…ط³طھط´ظپظ‰ ط£ظˆ ط§ظ„ظپط±ط¹ ط£ظˆ ط§ظ„ط³ط¬ظ†"
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6">
              {isReady && filteredCases.length === 0 ? (
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ط­ط§ظ„ط§طھ ظ…ط·ط§ط¨ظ‚ط©"
                  description="ط¬ط±ظ‘ط¨ طھط؛ظٹظٹط± ظƒظ„ظ…ط© ط§ظ„ط¨ط­ط« ط£ظˆ ط£ط¶ظپ ط­ط§ظ„ط© ط¬ط¯ظٹط¯ط© ظ„طھط¸ظ‡ط± ظپظٹ ط§ظ„ط¬ط¯ظˆظ„."
                />
              ) : (
                <CasesTable
                  cases={casesPagination.paginatedItems}
                  attachmentCounts={attachmentCounts}
                  onEdit={handleEdit}
                  onDelete={requestDelete}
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
                <p className="mt-3 text-sm font-bold text-amber-300">ط¬ط§ط±ظچ ط­ط°ظپ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ط­ط¯ط¯...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="?????????? ?????? ????????????"
        description="???????? ?????? ?????? ???????????? ???? ??????????."
        confirmLabel="??????"
        cancelLabel="??????????"
        tone="danger"
        onCancel={() => {
          setPendingDeleteId(null);
          toast.info("???? ?????????? ??????????", "???????? ???????????? ?????? ???? ???????? ???? ??????????.");
        }}
        onConfirm={() => void handleDelete()}
      />
    </ProtectedPage>
  );
}
