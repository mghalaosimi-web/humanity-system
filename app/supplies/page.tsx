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
    notes: item.notes || "ظ„ط§ ظٹظˆط¬ط¯",
    createdAt: formatExportDate(item.createdAt),
  }));

  const handleExportExcel = async () => {
    await downloadExcelWorkbook("supplies-report.xlsx", [
      {
        name: "ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ",
        rows: exportRows.map((item) => ({
          "ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶": item.patientName,
          "ط§ظ„ظ…طµط¯ط±": item.patientSource,
          "ط§ظ„ظ†ظˆط¹": item.supplyType,
          "ط§ظ„ظ…ط³طھظ„ط²ظ…": item.supplyName,
          "ط§ظ„ط³ط¹ط±": item.price,
          "ظ…ظ„ط§ط­ط¸ط§طھ": item.notes,
          "ط§ظ„طھط§ط±ظٹط®": item.createdAt,
        })),
      },
    ]);

    toast.success("طھظ… طھطµط¯ظٹط± ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ", "طھظ… ط¥ظ†ط´ط§ط، ظ…ظ„ظپ Excel ط¨ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط© ط§ظ„ط­ط§ظ„ظٹط©.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "طھظ‚ط±ظٹط± ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©",
      fileName: "supplies-report",
      filtersLabel:
        [
          search.trim() ? `ط¨ط­ط«: ${search.trim()}` : null,
          filter !== "all" ? `ط§ظ„ظ†ظˆط¹: ${filter}` : null,
        ]
          .filter(Boolean)
          .join(" - ") || "ظƒظ„ ط§ظ„ط³ط¬ظ„ط§طھ",
      stats: [
        { label: "ط¹ط¯ط¯ ط§ظ„ط³ط¬ظ„ط§طھ", value: filteredSupplies.length.toString() },
        {
          label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„طھظƒظ„ظپط©",
          value: formatCurrency(
            filteredSupplies.reduce((sum, item) => sum + item.price, 0),
          ),
        },
      ],
      columns: [
        { key: "patientName", label: "ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶" },
        { key: "patientSource", label: "ط§ظ„ظ…طµط¯ط±" },
        { key: "supplyType", label: "ط§ظ„ظ†ظˆط¹" },
        { key: "supplyName", label: "ط§ظ„ظ…ط³طھظ„ط²ظ…" },
        { key: "price", label: "ط§ظ„ط³ط¹ط±" },
        { key: "notes", label: "ظ…ظ„ط§ط­ط¸ط§طھ" },
        { key: "createdAt", label: "ط§ظ„طھط§ط±ظٹط®" },
      ],
      rows: exportRows,
      note: "طھظ‚ط±ظٹط± ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط© ظ…ط®طµطµ ظ„ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ط£ط±ط´ظپط© ظˆط§ظ„ظ…طھط§ط¨ط¹ط© ط§ظ„طھط´ط؛ظٹظ„ظٹط©.",
    });

    toast.success("طھظ… طھط¬ظ‡ظٹط² PDF", "ظپطھط­ ط§ظ„ظ†ط¸ط§ظ… ظ†ط³ط®ط© ط¬ط§ظ‡ط²ط© ظ„ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ط­ظپط¸ ظƒظ…ظ„ظپ PDF.");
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
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط³طھظ„ط²ظ… ظ†ط§ظ‚طµط©", "ط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶ ظˆظ†ظˆط¹ ط§ظ„ظ…ط³طھظ„ط²ظ… ظˆط§ط³ظ… ط§ظ„ظ…ط³طھظ„ط²ظ….");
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
          action: "طھط¹ط¯ظٹظ„",
          module: "ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©",
          entityId: updatedRecord.id,
          entityName: updatedRecord.patientName,
          actor: user,
          details: `طھط¹ط¯ظٹظ„ ظ…ط³طھظ„ط²ظ… ط·ط¨ظٹ: ${updatedRecord.supplyName}.`,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "طھط¹ط°ط± طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³طھظ„ط²ظ… ط§ظ„ط·ط¨ظٹ.";
        setErrorMessage(message);
        toast.error("ظپط´ظ„ طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³طھظ„ط²ظ…", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("طھظ… طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³طھظ„ط²ظ…", `طھظ… طھط­ط¯ظٹط« ${record.supplyName} ط¨ظ†ط¬ط§ط­.`);
    } else {
      try {
        const createPayload = Object.fromEntries(
          Object.entries(record).filter(([key]) => key !== "id"),
        ) as Omit<MedicalSupplyRecord, "id">;
        const createdRecord = await createRecord(createPayload);
        addAuditEntry({
          action: "ط¥ط¶ط§ظپط©",
          module: "ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©",
          entityId: createdRecord.id,
          entityName: createdRecord.patientName,
          actor: user,
          details: `ط¥ط¶ط§ظپط© ظ…ط³طھظ„ط²ظ… ط·ط¨ظٹ: ${createdRecord.supplyName}.`,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "طھط¹ط°ط± ط¥ط¶ط§ظپط© ط§ظ„ظ…ط³طھظ„ط²ظ… ط§ظ„ط·ط¨ظٹ.";
        setErrorMessage(message);
        toast.error("ظپط´ظ„ ط¥ط¶ط§ظپط© ط§ظ„ظ…ط³طھظ„ط²ظ…", message);
        setIsSubmitting(false);
        return;
      }
      toast.success("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ظ…ط³طھظ„ط²ظ…", `طھظ… ط­ظپط¸ ${record.supplyName} ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ.`);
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
        error instanceof Error ? error.message : "طھط¹ط°ط± ط­ط°ظپ ط§ظ„ظ…ط³طھظ„ط²ظ… ط§ظ„ط·ط¨ظٹ.";
      setErrorMessage(message);
      toast.error("ظپط´ظ„ ط­ط°ظپ ط§ظ„ظ…ط³طھظ„ط²ظ…", message);
      setPendingDeleteId(null);
      setActiveDeleteId(null);
      return;
    }
    addAuditEntry({
      action: "ط­ط°ظپ",
      module: "ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©",
      entityId: id,
      entityName: deletedSupply?.patientName,
      actor: user,
      details: `ط­ط°ظپ ظ…ط³طھظ„ط²ظ… ط·ط¨ظٹ ط¨ط¹ط¯ ط§ظ„طھط£ظƒظٹط¯: ${deletedSupply?.supplyName ?? "ط؛ظٹط± ظ…ط­ط¯ط¯"}.`,
    });
    if (editingId === id) {
      resetForm();
    }
    setPendingDeleteId(null);
    setActiveDeleteId(null);
    toast.success("طھظ… ط­ط°ظپ ط§ظ„ظ…ط³طھظ„ط²ظ…", `طھظ… ط­ط°ظپ ${deletedSupply?.supplyName ?? "ط§ظ„ظ…ط³طھظ„ط²ظ…"} ط¨ظ†ط¬ط§ط­.`);
  };

  return (
    <ProtectedPage section="supplies">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="glass-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">
              ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©
            </p>
            <h1 className="mt-2 text-3xl font-black">
              ط¥ط¯ط§ط±ط© ط§ظ„ط£ط¬ظ‡ط²ط© ظˆط§ظ„ط£ط¯ظˆط§طھ ط§ظ„ط¬ط±ط§ط­ظٹط© ظˆط§ظ„ط¹ظ…ظ„ظٹط§طھ
            </h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              ظˆط­ط¯ط© ظ…ط³طھظ‚ظ„ط© ط¹ظ† ط§ظ„طµظٹط¯ظ„ظٹط© ظ„طھظˆط«ظٹظ‚ ط§ظ„ط£ط¬ظ‡ط²ط© ظˆط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ظˆط§ظ„ط¹ظ…ظ„ظٹط§طھطŒ
              ظˆط±ط¨ط· طھظƒظ„ظپطھظ‡ط§ ط¨ط§ظ„ط­ط§ظ„ط§طھ ط£ظˆ ط§ظ„ط³ط¬ظ†ط§ط، ظˆط¥ط¯ط®ط§ظ„ظ‡ط§ ط¶ظ…ظ† ط§ظ„ظ…ط§ظ„ظٹط© ظˆط§ظ„طھظ‚ط§ط±ظٹط±.
            </p>
          </section>

          <SuppliesStats supplies={supplies} />

          {errorMessage ? (
            <div className="glass-panel rounded-[2rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {errorMessage}
            </div>
          ) : null}

          {!isReady ? <LoadingBlock label="ط¬ط§ط±ظٹ طھط­ظ…ظٹظ„ ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©..." /> : null}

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
                  ط³ط¬ظ„ ط§ظ„ظ…ط³طھظ„ط²ظ…ط§طھ
                </p>
                <h2 className="text-2xl font-black">ط¨ط­ط« ظˆظپظ„طھط±ط©</h2>
              </div>
              <div className="flex w-full flex-col gap-3 lg:max-w-4xl lg:flex-row lg:items-end lg:justify-end">
                <ExportActions
                  onExportPdf={handleExportPdf}
                  onExportExcel={handleExportExcel}
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ط¨ط­ط« ط¨ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶ ط£ظˆ ط§ظ„ظ…ط³طھظ„ط²ظ… ط£ظˆ ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ"
                  className={fieldClass}
                />
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className={fieldClass}
                >
                  <option value="all">ظƒظ„ ط§ظ„ط£ظ†ظˆط§ط¹</option>
                  <option value="ط¬ظ‡ط§ط²">ط£ط¬ظ‡ط²ط©</option>
                  <option value="ط£ط¯ط§ط© ط¬ط±ط§ط­ظٹط©">ط£ط¯ظˆط§طھ ط¬ط±ط§ط­ظٹط©</option>
                  <option value="ط¹ظ…ظ„ظٹط©">ط¹ظ…ظ„ظٹط§طھ</option>
                </select>
              </div>
            </div>
            <div className="mt-6">
              {isReady && filteredSupplies.length === 0 ? (
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ظ…ط³طھظ„ط²ظ…ط§طھ ظ…ط·ط§ط¨ظ‚ط©"
                  description="ط¬ط±ظ‘ط¨ طھط؛ظٹظٹط± ط§ظ„ظپظ„طھط±ط© ط£ظˆ ط£ط¶ظپ ظ…ط³طھظ„ط²ظ…ظ‹ط§ ط·ط¨ظٹظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§."
                />
              ) : (
                <SuppliesTable
                  supplies={filteredSupplies}
                  onEdit={editSupply}
                  onDelete={requestRemoveSupply}
                />
              )}
              {activeDeleteId ? (
                <p className="mt-3 text-sm font-bold text-amber-300">ط¬ط§ط±ظٹ ط­ط°ظپ ط§ظ„ظ…ط³طھظ„ط²ظ… ط§ظ„ظ…ط­ط¯ط¯...</p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="?????????? ?????? ????????????????"
        description="???????? ?????? ?????? ???????????????? ?????????? ???? ??????????."
        confirmLabel="??????"
        cancelLabel="??????????"
        tone="danger"
        onCancel={() => {
          setPendingDeleteId(null);
          toast.info("???? ?????????? ??????????", "???? ?????? ?????? ???? ????????????.");
        }}
        onConfirm={() => void removeSupply()}
      />
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60";
