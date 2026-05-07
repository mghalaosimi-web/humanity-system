"use client";

import { useMemo, useState } from "react";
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
import { usePagination } from "@/hooks/use-pagination";
import { usePrisonersData } from "@/hooks/use-system-data";
import { addAuditEntry } from "@/lib/audit";
import { formatCurrency } from "@/lib/cases";
import { downloadExcelWorkbook, openPdfReport } from "@/lib/export";
import { getPrisonerFinancialStatus } from "@/lib/prisoners";
import { useCurrentUser } from "@/providers/current-user-provider";
import { PrisonerFormValues, PrisonerRecord } from "@/types/prisoner";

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
  const {
    records: prisoners,
    createRecord,
    updateRecord,
    deleteRecord,
    isReady,
  } = usePrisonersData();
  const [form, setForm] = useState<PrisonerFormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDeleteId, setActiveDeleteId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const debouncedSearch = useDebouncedValue(search);
  const isEndingSoon = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8;
  const isEnded = (approvedAmount: number, usedAmount: number, approvedType: string) =>
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount >= approvedAmount;

  const attachmentCounts = useMemo(() => {
    return prisonerAttachments.reduce<Record<number, number>>((accumulator, attachment) => {
      accumulator[attachment.entityId] = (accumulator[attachment.entityId] ?? 0) + 1;
      return accumulator;
    }, {});
  }, [prisonerAttachments]);

  const filteredPrisoners = useMemo(() => prisoners.filter((item) => {
    const query = debouncedSearch.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [
        item.name,
        item.prisonerNumber,
        item.prisonName,
        item.prisonCity,
        item.authority,
        item.hospital,
      ].some((value) => value.toLowerCase().includes(query));

    const matchesFilter =
      filter === "all" ||
      (filter === "sanaa" && item.referredToSanaa) ||
      (filter === "soon" && isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType)) ||
      (filter === "ended" && isEnded(item.approvedAmount, item.usedAmount, item.approvedType));

    return matchesSearch && matchesFilter;
  }), [debouncedSearch, filter, prisoners]);
  const prisonersPagination = usePagination(filteredPrisoners, 8);
  const exportRows = filteredPrisoners.map((item) => ({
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
    search.trim() ? `ط¨ط­ط«: ${search.trim()}` : null,
    filter !== "all" ? `ظپظ„طھط±: ${filter}` : null,
  ]
    .filter(Boolean)
    .join(" - ");

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("prisoners-report.xlsx", [
      {
        name: "ط§ظ„ط³ط¬ظ†ط§ط،",
        rows: exportRows.map((item) => ({
          "ط§ظ„ط§ط³ظ…": item.name,
          "ط§ظ„ط³ط¬ظ†": item.prisonName,
          "ط§ظ„ظ…ط­ط§ظپط¸ط©": item.prisonCity,
          "ط§ظ„ط¬ظ‡ط©": item.authority,
          "ط§ظ„ظ…ط³طھط´ظپظ‰": item.hospital,
          "ط§ظ„ط§ط¹طھظ…ط§ط¯": item.approvedAmount,
          "ط§ظ„ط­ط§ظ„ط©": item.status,
        })),
      },
    ]);

    toast.success("طھظ… طھطµط¯ظٹط± ط§ظ„ط³ط¬ظ†ط§ط،", "طھظ… ط¥ظ†ط´ط§ط، ظ…ظ„ظپ Excel ط¨ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط¹ط±ظˆط¶ط© ط­ط§ظ„ظٹظ‹ط§.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "طھظ‚ط±ظٹط± ط§ظ„ط³ط¬ظ†ط§ط، ط§ظ„ط®ط§ط±ط¬ظٹظ† ظ„ظ„ط¹ظ„ط§ط¬",
      fileName: "prisoners-report",
      filtersLabel: filterLabels || "ظƒظ„ ط§ظ„ط³ط¬ظ†ط§ط،",
      stats: [
        { label: "ط¹ط¯ط¯ ط§ظ„ط³ط¬ظ†ط§ط،", value: filteredPrisoners.length.toString() },
        {
          label: "ط§ظ„ظ…ط­ظˆظ„ظˆظ† ط¥ظ„ظ‰ طµظ†ط¹ط§ط،",
          value: filteredPrisoners.filter((item) => item.referredToSanaa).length.toString(),
        },
        {
          label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپ",
          value: formatCurrency(
            filteredPrisoners.reduce((sum, item) => sum + item.usedAmount, 0),
          ),
        },
      ],
      columns: [
        { key: "name", label: "ط§ظ„ط§ط³ظ…" },
        { key: "prisonName", label: "ط§ظ„ط³ط¬ظ†" },
        { key: "prisonCity", label: "ط§ظ„ظ…ط­ط§ظپط¸ط©" },
        { key: "authority", label: "ط§ظ„ط¬ظ‡ط©" },
        { key: "hospital", label: "ط§ظ„ظ…ط³طھط´ظپظ‰" },
        { key: "approvedAmount", label: "ط§ظ„ط§ط¹طھظ…ط§ط¯" },
        { key: "status", label: "ط§ظ„ط­ط§ظ„ط©" },
      ],
      rows: exportRows,
      note: "طھظ‚ط±ظٹط± ط§ظ„ط³ط¬ظ†ط§ط، ظٹط³طھط®ط¯ظ… ظ„ظ„ظ…طھط§ط¨ط¹ط© ط§ظ„ط·ط¨ظٹط© ظˆط§ظ„ط¥ط¯ط§ط±ظٹط© ظˆط§ظ„ط£ط±ط´ظپط© ط§ظ„ط±ط³ظ…ظٹط©.",
    });

    toast.success("طھظ… طھط¬ظ‡ظٹط² PDF", "ظپطھط­ ط§ظ„ظ†ط¸ط§ظ… ظ†ط³ط®ط© ط¬ط§ظ‡ط²ط© ظ„ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ط­ظپط¸ ظƒظ…ظ„ظپ PDF.");
  };

  const handleChange = (
    field: keyof PrisonerFormValues,
    value: string | boolean,
  ) => {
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
      toast.error("ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط³ط§ط³ظٹط© ظ†ط§ظ‚طµط©", "ط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ط³ط¬ظٹظ† ظˆط§ظ„ط³ط¬ظ† ظˆط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط³ط¤ظˆظ„ط© ظˆظ†ظˆط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯.");
      return;
    }

    setIsSubmitting(true);

    const record: PrisonerRecord = {
      id: editingId ?? Date.now(),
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
      approvedAmount:
        form.approvedType === "اعتماد مفتوح" ? 0 : Number(form.approvedAmount || 0),
      usedAmount: Number(form.usedAmount || 0),
      notes: form.notes.trim(),
      profileImageUrl: form.profileImageUrl || null,
      totalRequiredAmount:
        editingId !== null
          ? prisoners.find((item) => item.id === editingId)?.totalRequiredAmount ?? 0
          : 0,
      totalPaidAmount:
        editingId !== null
          ? prisoners.find((item) => item.id === editingId)?.totalPaidAmount ?? 0
          : 0,
      createdAt:
        editingId !== null
          ? prisoners.find((item) => item.id === editingId)?.createdAt ??
            new Date().toISOString()
          : new Date().toISOString(),
    };

    if (editingId !== null) {
      try {
        const updatedRecord = await updateRecord(editingId, record as unknown as Record<string, unknown>);
        addAuditEntry({
          action: "طھط¹ط¯ظٹظ„",
          module: "ط§ظ„ط³ط¬ظ†ط§ط،",
          entityId: updatedRecord.id,
          entityName: updatedRecord.name,
          actor: user,
          details: "طھط¹ط¯ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط³ط¬ظٹظ† ط®ط§ط±ط¬ ظ„ظ„ط¹ظ„ط§ط¬.",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "طھط¹ط°ط± طھط¹ط¯ظٹظ„ ط§ظ„ط³ط¬ظٹظ†.";
        setErrorMessage(message);
        toast.error("ظپط´ظ„ طھط¹ط¯ظٹظ„ ط§ظ„ط³ط¬ظٹظ†", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("طھظ… طھط¹ط¯ظٹظ„ ط§ظ„ط³ط¬ظٹظ†", `طھظ… طھط­ط¯ظٹط« ظ…ظ„ظپ ${record.name} ط¨ظ†ط¬ط§ط­.`);
    } else {
      try {
        const createPayload = Object.fromEntries(
          Object.entries(record).filter(([key]) => key !== "id"),
        ) as Omit<PrisonerRecord, "id">;
        const createdRecord = await createRecord(createPayload);
        addAuditEntry({
          action: "ط¥ط¶ط§ظپط©",
          module: "ط§ظ„ط³ط¬ظ†ط§ط،",
          entityId: createdRecord.id,
          entityName: createdRecord.name,
          actor: user,
          details: "ط¥ط¶ط§ظپط© ط³ط¬ظٹظ† ط®ط§ط±ط¬ ظ„ظ„ط¹ظ„ط§ط¬.",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "طھط¹ط°ط± ط¥ط¶ط§ظپط© ط§ظ„ط³ط¬ظٹظ†.";
        setErrorMessage(message);
        toast.error("ظپط´ظ„ ط¥ط¶ط§ظپط© ط§ظ„ط³ط¬ظٹظ†", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ط³ط¬ظٹظ†", `طھظ… ط­ظپط¸ ${record.name} ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ.`);
    }

    setErrorMessage("");
    setIsSubmitting(false);
    resetForm();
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
      await deleteRecord(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حذف السجين.";
      setErrorMessage(message);
      toast.error("فشل حذف السجين", message);
      setPendingDeleteId(null);
      setActiveDeleteId(null);
      return;
    }
    addAuditEntry({
      action: "حذف",
      module: "السجناء",
      entityId: id,
      entityName: deletedPrisoner?.name,
      actor: user,
      details: "حذف سجين من السجل المحلي بعد التأكيد.",
    });
    if (editingId === id) {
      resetForm();
    }
    setPendingDeleteId(null);
    setActiveDeleteId(null);
    toast.success("تم حذف السجين", `تم حذف ${deletedPrisoner?.name ?? "السجين"} بنجاح.`);
  };

  return (
    <ProtectedPage section="prisoners">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="glass-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">ظˆط­ط¯ط© ط§ظ„ط³ط¬ظ†ط§ط،</p>
            <h1 className="mt-2 text-3xl font-black">
              ط¥ط¯ط§ط±ط© ط§ظ„ط³ط¬ظ†ط§ط، ط§ظ„ط®ط§ط±ط¬ظٹظ† ظ„ظ„ط¹ظ„ط§ط¬
            </h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              ظˆط­ط¯ط© ظ…ط³طھظ‚ظ„ط© ط¹ظ† ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط¹ط§ظ…ط© ظ„ط¥ط¯ط§ط±ط© ط¨ظٹط§ظ†ط§طھ ط§ظ„ط³ط¬ظٹظ†طŒ ط§ظ„ط³ط¬ظ†طŒ ط§ظ„ط¬ظ‡ط©
              ط§ظ„ظ…ط³ط¤ظˆظ„ط©طŒ ط³ط¨ط¨ ط§ظ„ط®ط±ظˆط¬ ظ„ظ„ط¹ظ„ط§ط¬طŒ ط§ظ„طھط­ظˆظٹظ„ ط¥ظ„ظ‰ طµظ†ط¹ط§ط،طŒ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط§ظ„ظٹ.
            </p>
          </section>

          <PrisonersStats prisoners={prisoners} />

          {errorMessage ? (
            <div className="glass-panel rounded-[2rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="ط¬ط§ط±ظٹ طھط­ظ…ظٹظ„ ط³ط¬ظ„ط§طھ ط§ظ„ط³ط¬ظ†ط§ط،..." /> : null}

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
            title="ط±ظپط¹ طµظˆط± ط§ظ„ط³ط¬ظ†ط§ط، ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¹ظ„ط§ط¬ظٹط©"
            description="ط§ط±ط¨ط· طµظˆط± ط§ظ„ط³ط¬ظٹظ† ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط·ط¨ظٹط© ظˆظ…ظ„ظپط§طھ PDF ظ…ط¨ط§ط´ط±ط© ط¨ظ…ظ„ظپظ‡ ط§ظ„ط¹ظ„ط§ط¬ظٹ."
            targets={prisoners.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.prisonName} - ${item.hospital}`,
            }))}
          />

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">
                  ط³ط¬ظ„ ط§ظ„ط³ط¬ظ†ط§ط،
                </p>
                <h2 className="text-2xl font-black">ط¨ط­ط« ظˆظپظ„طھط±ط© ظˆظ…طھط§ط¨ط¹ط©</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions
                  onExportPdf={handleExportPdf}
                  onExportExcel={handleExportExcel}
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„ط³ط¬ظ† ط£ظˆ ط§ظ„ظ…ط­ط§ظپط¸ط© ط£ظˆ ط§ظ„ط¬ظ‡ط© ط£ظˆ ط§ظ„ظ…ط³طھط´ظپظ‰"
                  className={fieldClass}
                />
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className={fieldClass}
                >
                  <option value="all">ظƒظ„ ط§ظ„ط³ط¬ظ†ط§ط،</option>
                  <option value="sanaa">ط§ظ„ظ…ط­ظˆظ„ظˆظ† ط¥ظ„ظ‰ طµظ†ط¹ط§ط،</option>
                  <option value="soon">ظ‚ط§ط±ط¨ ط¹ظ„ظ‰ ط§ظ„ط§ظ†طھظ‡ط§ط،</option>
                  <option value="ended">ظ…ظ†طھظ‡ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯</option>
                </select>
              </div>
            </div>

            <div className="mt-6">
              {isReady && filteredPrisoners.length === 0 ? (
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ط³ط¬ظ„ط§طھ ط³ط¬ظ†ط§ط،"
                  description="ط¬ط±ظ‘ط¨ طھط؛ظٹظٹط± ط§ظ„ظپظ„طھط±ط© ط£ظˆ ط£ط¶ظپ ط³ط¬ظٹظ†ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§ ظ„ظٹط¸ظ‡ط± ظ‡ظ†ط§."
                />
              ) : (
                <PrisonersTable
                  prisoners={prisonersPagination.paginatedItems}
                  attachmentCounts={attachmentCounts}
                  onEdit={editPrisoner}
                  onDelete={requestRemovePrisoner}
                />
              )}
              <PaginationControls
                page={prisonersPagination.page}
                totalPages={prisonersPagination.totalPages}
                totalItems={prisonersPagination.totalItems}
                rangeStart={prisonersPagination.rangeStart}
                rangeEnd={prisonersPagination.rangeEnd}
                onPageChange={prisonersPagination.setPage}
                onNext={prisonersPagination.nextPage}
                onPrevious={prisonersPagination.previousPage}
              />
              {activeDeleteId ? (
                <p className="mt-3 text-sm font-bold text-amber-300">ط¬ط§ط±ظٹ ط­ط°ظپ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ط­ط¯ط¯...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="?????????? ?????? ????????????"
        description="???????? ?????? ?????? ???????????? ???? ?????????? ????????????."
        confirmLabel="??????"
        cancelLabel="??????????"
        tone="danger"
        onCancel={() => {
          setPendingDeleteId(null);
          toast.info("???? ?????????? ??????????", "???? ?????? ?????? ???? ??????.");
        }}
        onConfirm={() => void removePrisoner()}
      />
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60";
