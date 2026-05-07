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
    selectedPatient.hospital.includes("ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹط©");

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
    sourceType: item.sourceType === "inside" ? "ط¯ط§ط®ظ„ظٹ" : "ط®ط§ط±ط¬ظٹ",
    providerName: item.providerName || "ط؛ظٹط± ظ…ط­ط¯ط¯",
    price: formatCurrency(item.price),
    notes: item.notes || "ظ„ط§ ظٹظˆط¬ط¯",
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
      providerName: "ظ‡ظٹط¦ط© ط§ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ ط¨ط­ط¬ط©",
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyTreatmentForm);
  };

  const handleSave = async () => {
    if (!selectedPatient || !form.medicineName.trim()) {
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¹ظ„ط§ط¬ ظ†ط§ظ‚طµط©", "ط§ط®طھط± ط§ظ„ط­ط§ظ„ط© ظˆط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ط¯ظˆط§ط، ط£ظˆ ط§ظ„ظˆطµظپط© ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸.");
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
        (form.sourceType === "inside" ? "ظ‡ظٹط¦ط© ط§ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ ط¨ط­ط¬ط©" : "ط¬ظ‡ط© ط®ط§ط±ط¬ظٹط©"),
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
          action: "طھط¹ط¯ظٹظ„",
          module: "ط§ظ„طµظٹط¯ظ„ظٹط©",
          entityId: updated.id,
          entityName: updated.patientName,
          actor: user,
          details: `طھط¹ط¯ظٹظ„ ظˆطµظپط© ط¯ظˆط§ط¦ظٹط©: ${updated.medicineName}.`,
        });
        toast.success("طھظ… طھط­ط¯ظٹط« ط§ظ„ط¹ظ„ط§ط¬", `طھظ… طھط­ط¯ظٹط« ${updated.medicineName} ط¨ظ†ط¬ط§ط­.`);
      } else {
        const created = await createRecord(nextRecord);
        addAuditEntry({
          action: "ط¥ط¶ط§ظپط©",
          module: "ط§ظ„طµظٹط¯ظ„ظٹط©",
          entityId: created.id,
          entityName: created.patientName,
          actor: user,
          details: `ط¥ط¶ط§ظپط© ظˆطµظپط© ط¯ظˆط§ط¦ظٹط© ط¬ط¯ظٹط¯ط©: ${created.medicineName}.`,
        });
        toast.success("طھظ… ط­ظپط¸ ط§ظ„ط¹ظ„ط§ط¬", `طھظ…طھ ط¥ط¶ط§ظپط© ${created.medicineName} ط¥ظ„ظ‰ ط³ط¬ظ„ ط§ظ„طµظٹط¯ظ„ظٹط©.`);
      }

      resetForm();
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± ط­ظپط¸ ط§ظ„ط¹ظ„ط§ط¬",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط­ظپط¸ ظˆطµظپط© ط§ظ„طµظٹط¯ظ„ظٹط©.",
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
        "تعذر حذف العلاج",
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
        name: "ط§ظ„طµظٹط¯ظ„ظٹط©",
        rows: exportRows.map((item) => ({
          "ط§ط³ظ… ط§ظ„ظ…ط³طھظپظٹط¯": item.patientName,
          "ط§ظ„طھط´ط®ظٹطµ": item.diagnosis,
          "ط§ظ„ط¯ظˆط§ط،": item.medicineName,
          "ط§ظ„ظƒظ…ظٹط©": item.quantity,
          "ط§ظ„ط¬ظ‡ط©": item.providerName,
          "ط§ظ„ظ…طµط¯ط±": item.sourceType,
          "ط§ظ„ط³ط¹ط±": item.price,
          "ظ…ظ„ط§ط­ط¸ط§طھ": item.notes,
          "ط§ظ„طھط§ط±ظٹط®": item.createdAt,
        })),
      },
    ]);
    toast.success("طھظ… طھطµط¯ظٹط± ط§ظ„طµظٹط¯ظ„ظٹط©", "طھظ… ط¥ظ†ط´ط§ط، ظ…ظ„ظپ Excel ظ„ط³ط¬ظ„ ط§ظ„ط¹ظ„ط§ط¬ط§طھ ط§ظ„ط­ط§ظ„ظٹ.");
  };

  const handleExportPdf = () => {
    openPdfReport({
      title: "طھظ‚ط±ظٹط± ط§ظ„طµظٹط¯ظ„ظٹط©",
      fileName: "pharmacy-report",
      filtersLabel: [search ? `ط¨ط­ط«: ${search}` : null, dateFilter ? `ط§ظ„طھط§ط±ظٹط®: ${dateFilter}` : null]
        .filter(Boolean)
        .join(" - "),
      stats: [
        { label: "ط¹ط¯ط¯ ط§ظ„ط¹ظ„ط§ط¬ط§طھ", value: filteredTreatments.length.toString() },
        { label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظپطھط±ط©", value: formatCurrency(totalCost) },
        { label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظٹظˆظ…", value: formatCurrency(todayTotal) },
      ],
      columns: [
        { key: "patientName", label: "ط§ظ„ظ…ط³طھظپظٹط¯" },
        { key: "diagnosis", label: "ط§ظ„طھط´ط®ظٹطµ" },
        { key: "medicineName", label: "ط§ظ„ط¯ظˆط§ط،" },
        { key: "quantity", label: "ط§ظ„ظƒظ…ظٹط©" },
        { key: "sourceType", label: "ط§ظ„ظ…طµط¯ط±" },
        { key: "providerName", label: "ط§ظ„ط¬ظ‡ط©" },
        { key: "price", label: "ط§ظ„ط³ط¹ط±" },
      ],
      rows: exportRows,
      note: "ظ‡ط°ط§ ط§ظ„طھظ‚ط±ظٹط± ظٹط¹ط±ط¶ ظˆطµظپط§طھ ط§ظ„طµظٹط¯ظ„ظٹط© ظ…ط¹ طھظ…ظٹظٹط² ط§ظ„ظ…طµط¯ط± ط§ظ„ط¯ط§ط®ظ„ظٹ ظˆط§ظ„ط®ط§ط±ط¬ظٹ ظˆط§ظ„طھظƒظ„ظپط© ط§ظ„طھط´ط؛ظٹظ„ظٹط©.",
    });
    toast.success("طھظ… طھط¬ظ‡ظٹط² PDF", "طھظ… ظپطھط­ طھظ‚ط±ظٹط± ط§ظ„طµظٹط¯ظ„ظٹط© ط§ظ„ط¬ط§ظ‡ط² ظ„ظ„ط·ط¨ط§ط¹ط©.");
  };

  return (
    <ProtectedPage section="pharmacy">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">ظˆط­ط¯ط© ط§ظ„طµظٹط¯ظ„ظٹط©</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">ط¥ط¯ط§ط±ط© ط§ظ„ط¹ظ„ط§ط¬ ظˆط§ظ„ظˆطµظپط§طھ ط¨ط´ظƒظ„ ط³ط±ظٹط¹ ظˆظ…ظ†ط§ط³ط¨ ظ„ظ„ط¹ظ…ظ„ ط§ظ„ظٹظˆظ…ظٹ</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            ط§ط®طھط± ط§ظ„ط­ط§ظ„ط© ط£ظˆ ط§ظ„ط³ط¬ظٹظ†طŒ ط­ط¯ظ‘ط¯ ط¥ظ† ظƒط§ظ† ط§ظ„ط¹ظ„ط§ط¬ ط¯ط§ط®ظ„ظٹظ‹ط§ ط£ظˆ ط®ط§ط±ط¬ظٹظ‹ط§طŒ ط«ظ… ط³ط¬ظ‘ظ„ ط§ظ„ظƒظ…ظٹط© ظˆط§ظ„طھظƒظ„ظپط© ظˆط§ظ„ط¬ظ‡ط© ظˆط§ظ„ظˆطµظپط© ط§ظ„ظ…ط±ظپظ‚ط©.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط¹ظ„ط§ط¬ط§طھ ط§ظ„ظٹظˆظ…" value={formatCurrency(todayTotal)} />
          <MetricCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظپطھط±ط© ط§ظ„ظ…ط¹ط±ظˆط¶ط©" value={formatCurrency(totalCost)} />
          <MetricCard title="ط¹ط¯ط¯ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط¹ط±ظˆط¶ط©" value={filteredTreatments.length.toString()} />
        </div>

        {!isReady || !casesReady || !prisonersReady ? (
          <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„طµظٹط¯ظ„ظٹط©..." />
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">
              {editingId ? "طھط¹ط¯ظٹظ„ ظˆطµظپط© / ط¹ظ„ط§ط¬" : "ط¥ط¶ط§ظپط© ظˆطµظپط© / ط¹ظ„ط§ط¬"}
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label="ط§ظ„ظ…ط³طھظپظٹط¯" className="md:col-span-2">
                <select
                  value={selectedPatientKey}
                  onChange={(event) => setSelectedPatientKey(event.target.value)}
                  className={fieldClass}
                >
                  {patientOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.name} - {item.source === "case" ? "ط­ط§ظ„ط©" : "ط³ط¬ظٹظ†"}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="ط§ظ„طھط´ط®ظٹطµ" className="md:col-span-2">
                <textarea value={selectedPatient?.diagnosis ?? ""} disabled className={`${fieldClass} min-h-24 opacity-80`} />
              </Field>

              <Field label="ط§ط³ظ… ط§ظ„ط¯ظˆط§ط، / ط§ظ„ط®ط¯ظ…ط©">
                <input
                  value={form.medicineName}
                  onChange={(event) => setForm((current) => ({ ...current, medicineName: event.target.value }))}
                  className={fieldClass}
                  placeholder="ظ…ط«ط§ظ„: ظ…ط¶ط§ط¯ ط­ظٹظˆظٹ / ط¬ظ„ط³ط© ط¹ظ„ط§ط¬"
                />
              </Field>

              <Field label="ط§ظ„ظƒظ…ظٹط©">
                <input
                  type="number"
                  value={form.quantity}
                  onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                  className={fieldClass}
                />
              </Field>

              <Field label="ط§ظ„ظ…طµط¯ط±">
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
                  <option value="inside">ط¯ط§ط®ظ„ ط§ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ</option>
                  <option value="outside">ط®ط§ط±ط¬ ط§ظ„ظ…ط³طھط´ظپظ‰</option>
                </select>
              </Field>

              <Field label="ط§ظ„ط¬ظ‡ط©">
                <input
                  value={form.providerName}
                  onChange={(event) => setForm((current) => ({ ...current, providerName: event.target.value }))}
                  className={fieldClass}
                  placeholder="ظ…ط«ط§ظ„: طµظٹط¯ظ„ظٹط© ط®ط§ط±ط¬ظٹط© / ظ…ط±ظƒط² ط£ط´ط¹ط©"
                />
              </Field>

              <Field label="ط§ظ„ط³ط¹ط±">
                <input
                  type="number"
                  value={form.price}
                  onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                  className={fieldClass}
                  placeholder="ط£ط¯ط®ظ„ ط§ظ„ط³ط¹ط±"
                />
              </Field>

              <Field label="طھط³ط¹ظٹط± ط¯ط§ط®ظ„ظٹ ط³ط±ظٹط¹">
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
                  <option value="">ط§ط®طھط± ط®ط¯ظ…ط© ط¯ط§ط®ظ„ظٹط©</option>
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
                  ? "ظٹظ…ظƒظ† ط§ط³طھط®ط¯ط§ظ… طھط³ط¹ظٹط± ط§ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ ط¨ط­ط¬ط© ظ…ط¹ ط§ظ„ط®طµظ… ط§ظ„طھظ„ظ‚ط§ط¦ظٹ 30% ط¹ظ†ط¯ ط§ط®طھظٹط§ط± ط®ط¯ظ…ط© ط¯ط§ط®ظ„ظٹط© ظ…ظ†ط§ط³ط¨ط©."
                  : "ط¥ط°ط§ ظƒط§ظ† ط§ظ„ط¹ظ„ط§ط¬ ط®ط§ط±ط¬ ط§ظ„ظ…ط³طھط´ظپظ‰ ط£ظˆ ط§ظ„ط­ط§ظ„ط© ظ„ظٹط³طھ ظپظٹ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹطŒ ظپظٹطھظ… ط¥ط¯ط®ط§ظ„ ط§ظ„ط³ط¹ط± ظٹط¯ظˆظٹظ‹ط§ ط¨ط¯ظˆظ† ط®طµظ… طھظ„ظ‚ط§ط¦ظٹ."}
              </div>

              <Field label="ظ…ظ„ط§ط­ط¸ط§طھ" className="md:col-span-2">
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  className={`${fieldClass} min-h-28`}
                  placeholder="طھط¹ظ„ظٹظ…ط§طھ ط§ظ„طµط±ظپ ط£ظˆ طھظپط§طµظٹظ„ ط§ظ„ظˆطµظپط©"
                />
              </Field>

              <div className="md:col-span-2">
                <ImageUploadField
                  label="طµظˆط±ط© ط§ظ„ظˆطµظپط©"
                  value={form.prescriptionImageUrl}
                  onChange={(value) => setForm((current) => ({ ...current, prescriptionImageUrl: value }))}
                  helper="ظٹظ…ظƒظ† ط¥ط±ظپط§ظ‚ طµظˆط±ط© ط§ظ„ظˆطµظپط© ط£ظˆ طµظˆط±ط© ط§ظ„ط¹ظ„ط§ط¬ ظ„طھظˆط«ظٹظ‚ ط§ظ„طµط±ظپ."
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
                {isSubmitting ? "ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸..." : editingId ? "ط­ظپط¸ ط§ظ„طھط¹ط¯ظٹظ„" : "ط¥ط¶ط§ظپط© ط¹ظ„ط§ط¬"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                disabled={isSubmitting}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black"
              >
                ط¥ظ„ط؛ط§ط، / طھظپط±ظٹط؛
              </button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-black">ط¹ظ„ط§ط¬ط§طھ ط§ظ„ظٹظˆظ… ظˆط³ط¬ظ„ ط§ظ„طµط±ظپ</h2>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  ط§ط¨ط­ط« ط¨ط³ط±ط¹ط©طŒ طµظپظ‘ظگ ط¨ط§ظ„طھط§ط±ظٹط®طŒ ظˆطµط¯ظ‘ط± ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط­ط§ظ„ظٹ ط¥ظ„ظ‰ PDF ط£ظˆ Excel.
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
                  ط¥ط¶ط§ظپط© ط¹ظ„ط§ط¬
                </button>
                <ExportActions onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ط§ط¨ط­ط« ط¨ط§ط³ظ… ط§ظ„ظ…ط³طھظپظٹط¯ ط£ظˆ ط§ظ„ط¯ظˆط§ط، ط£ظˆ ط§ظ„ط¬ظ‡ط©"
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
                  <option value="all">ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ</option>
                  <option value="inside">ط¯ط§ط®ظ„ظٹ</option>
                  <option value="outside">ط®ط§ط±ط¬ظٹ</option>
                </select>
              </div>
            </div>

            {filteredTreatments.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ط¹ظ„ط§ط¬ط§طھ ظ…ط·ط§ط¨ظ‚ط©"
                  description="ط§ط¨ط¯ط£ ط¨ط¥ط¶ط§ظپط© ظˆطµظپط© ط¬ط¯ظٹط¯ط© ط£ظˆ ط؛ظٹظ‘ط± ط§ظ„ط¨ط­ط« ظˆط§ظ„طھط§ط±ظٹط® ظ„ط¹ط±ط¶ ط§ظ„ظ†طھط§ط¦ط¬."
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
                          <CardMeta label="ط§ظ„ط¯ظˆط§ط،" value={item.medicineName} />
                          <CardMeta label="ط§ظ„ظƒظ…ظٹط©" value={String(item.quantity)} />
                          <CardMeta label="ط§ظ„طھط§ط±ظٹط®" value={new Date(item.createdAt).toLocaleDateString("ar-YE")} />
                          <CardMeta label="ط§ظ„ط³ط¹ط±" value={formatCurrency(item.price)} />
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="table-shell hidden md:block">
                    <table className="w-full min-w-[1280px] text-right">
                      <thead className="sticky top-0 z-10 bg-[color-mix(in_srgb,var(--surface-1)_97%,transparent)] backdrop-blur-xl">
                        <tr>
                          {["ط§ظ„ظ…ط³طھظپظٹط¯", "ط§ظ„طھط´ط®ظٹطµ", "ط§ظ„ط¯ظˆط§ط،", "ط§ظ„ظƒظ…ظٹط©", "ط§ظ„ط­ط§ظ„ط©", "ط§ظ„ط¬ظ‡ط©", "ط§ظ„ط³ط¹ط±", "ط§ظ„طھط§ط±ظٹط®", "ط¥ط¬ط±ط§ط،"].map((head) => (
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
                            <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">{item.providerName || "ط؛ظٹط± ظ…ط­ط¯ط¯"}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.price)}</td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--muted)]">
                              {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                            </td>
                            <td className="border-b border-[var(--border-color)] px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={(event) => { event.stopPropagation(); handleEdit(item); }} className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300">
                                  طھط¹ط¯ظٹظ„
                                </button>
                                <button type="button" onClick={(event) => { event.stopPropagation(); requestDelete(item); }} className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300">
                                  ط­ط°ظپ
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
                  <p className="text-sm font-bold text-[var(--accent)]">طھظپط§طµظٹظ„ ط§ظ„ط¹ظ„ط§ط¬</p>
                  {selectedTreatment ? (
                    <div className="mt-4 space-y-4">
                      <div>
                        <h3 className="text-xl font-black">{selectedTreatment.patientName}</h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">{selectedTreatment.diagnosis}</p>
                      </div>
                      <StatusBadge sourceType={selectedTreatment.sourceType} />
                      <DetailRow label="ط§ظ„ط¯ظˆط§ط،" value={selectedTreatment.medicineName} />
                      <DetailRow label="ط§ظ„ظƒظ…ظٹط©" value={String(selectedTreatment.quantity)} />
                      <DetailRow label="ط§ظ„ط³ط¹ط±" value={formatCurrency(selectedTreatment.price)} />
                      <DetailRow label="ط§ظ„ط¬ظ‡ط©" value={selectedTreatment.providerName || "ط؛ظٹط± ظ…ط­ط¯ط¯"} />
                      <DetailRow label="ط§ظ„طھط§ط±ظٹط®" value={new Date(selectedTreatment.createdAt).toLocaleString("ar-YE")} />
                      <DetailRow label="ظ…ظ„ط§ط­ط¸ط§طھ" value={selectedTreatment.notes || "ظ„ط§ طھظˆط¬ط¯ ظ…ظ„ط§ط­ط¸ط§طھ"} />
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(selectedTreatment)}
                          className="rounded-2xl bg-sky-500/15 px-4 py-3 text-sm font-black text-sky-300"
                        >
                          طھط¹ط¯ظٹظ„ ظ…ط¨ط§ط´ط±
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(selectedTreatment)}
                          className="rounded-2xl bg-rose-500/15 px-4 py-3 text-sm font-black text-rose-300"
                        >
                          ط­ط°ظپ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-color)] p-5 text-center text-sm text-[var(--muted)]">
                      ط§ط®طھط± طµظپظ‹ط§ ظ…ظ† ط§ظ„ط¬ط¯ظˆظ„ ظ„ط¹ط±ط¶ ط§ظ„طھظپط§طµظٹظ„ ظˆط§ظ„طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط¨ط§ط´ط±.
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
      {inside ? "ط¯ط§ط®ظ„ظٹ" : "ط®ط§ط±ط¬ظٹ"}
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
