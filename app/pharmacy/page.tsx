"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import { fetchPatients } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { PatientRecord } from "@/types/patient";

type MedicineRecord = {
  id: number;
  name: string;
  category?: string | null;
  unit?: string | null;
  defaultPrice: number;
  stockQuantity: number;
  minStockAlert: number;
  expiryDate?: string | null;
  supplier?: string | null;
  notes?: string | null;
  active: boolean;
};

type PrescriptionRecord = {
  id: number;
  caseId: number;
  patientId: number;
  doctorName?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  createdAt: string;
  patient?: { fullName?: string | null } | null;
  patientCase?: { id: number } | null;
  items?: Array<{
    id: number;
    medicineId?: number | null;
    medicineName: string;
    quantity: number;
    unitPrice: number;
    total: number;
    dosage?: string | null;
    duration?: string | null;
    instructions?: string | null;
  }>;
  createdBy?: { name?: string | null } | null;
};

type StockMovementRecord = {
  id: number;
  medicineId: number;
  type: string;
  quantity: number;
  reason?: string | null;
  createdAt: string;
  medicine?: { name: string } | null;
  createdBy?: { name?: string | null } | null;
};

type DirectDispenseRecord = {
  id: number;
  patientName: string;
  patientPhone?: string | null;
  age?: string | null;
  diagnosis?: string | null;
  medicineId?: number | null;
  medicineName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  notes?: string | null;
  dispensedAt: string;
  dispensedBy?: { name?: string | null } | null;
};

type MedicineFormState = {
  name: string;
  category: string;
  unit: string;
  defaultPrice: string;
  stockQuantity: string;
  minStockAlert: string;
  expiryDate: string;
  supplier: string;
  notes: string;
  active: boolean;
};

type StockFormState = {
  medicineId: string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: string;
  reason: string;
};

type DirectDispenseFormState = {
  patientName: string;
  patientPhone: string;
  age: string;
  diagnosis: string;
  notes: string;
};

type RegisteredDispenseState = {
  patientId: string;
  caseId: string;
};

type SelectedMedicineDraft = {
  medicineId: number;
  quantity: string;
  unitPrice: string;
  dosage: string;
  duration: string;
  instructions: string;
};

type ActionPanel = "medicine" | "registered" | "direct" | "stock";

const defaultMedicineForm: MedicineFormState = {
  name: "",
  category: "",
  unit: "",
  defaultPrice: "",
  stockQuantity: "",
  minStockAlert: "10",
  expiryDate: "",
  supplier: "",
  notes: "",
  active: true,
};

const defaultStockForm: StockFormState = {
  medicineId: "",
  type: "IN",
  quantity: "",
  reason: "",
};

const defaultDirectDispenseForm: DirectDispenseFormState = {
  patientName: "",
  patientPhone: "",
  age: "",
  diagnosis: "",
  notes: "",
};

const defaultRegisteredDispense: RegisteredDispenseState = {
  patientId: "",
  caseId: "",
};

const inputClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60";

export default function PharmacyPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [medicines, setMedicines] = useState<MedicineRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [directDispenses, setDirectDispenses] = useState<DirectDispenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState<ActionPanel>("registered");
  const [search, setSearch] = useState("");
  const [medicineForm, setMedicineForm] = useState(defaultMedicineForm);
  const [editingMedicineId, setEditingMedicineId] = useState<number | null>(null);
  const [stockForm, setStockForm] = useState(defaultStockForm);
  const [directForm, setDirectForm] = useState(defaultDirectDispenseForm);
  const [registeredForm, setRegisteredForm] = useState(defaultRegisteredDispense);
  const [selectedDirectMedicines, setSelectedDirectMedicines] = useState<Record<number, SelectedMedicineDraft>>({});
  const [selectedRegisteredMedicines, setSelectedRegisteredMedicines] = useState<Record<number, SelectedMedicineDraft>>({});

  const canView = !!user && canUserPerform(user, "pharmacy", "read");
  const canCreate = !!user && canUserPerform(user, "pharmacy", "create");
  const canEdit = !!user && canUserPerform(user, "pharmacy", "update");

  useEffect(() => {
    void loadPharmacyWorkspace();
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((item) => String(item.id) === registeredForm.patientId) ?? null,
    [patients, registeredForm.patientId],
  );

  const selectedCase = useMemo(
    () =>
      selectedPatient?.cases?.find((item) => String(item.id) === registeredForm.caseId) ?? null,
    [selectedPatient, registeredForm.caseId],
  );

  const medicineOptions = useMemo<SmartSelectOption[]>(
    () =>
      medicines
        .filter((item) => item.active)
        .map((item) => ({
          value: String(item.id),
          label: item.name,
          description: `${item.unit || "وحدة"} - متوفر ${item.stockQuantity}`,
          metadata: {
            defaultPrice: item.defaultPrice,
            stockQuantity: item.stockQuantity,
            unit: item.unit,
            category: item.category,
          },
        })),
    [medicines],
  );

  const filteredMedicines = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return medicines;
    }

    return medicines.filter((item) =>
      [item.name, item.category || "", item.supplier || ""].join(" ").toLowerCase().includes(query),
    );
  }, [medicines, search]);

  const lowStockMedicines = useMemo(
    () => medicines.filter((item) => item.stockQuantity <= item.minStockAlert),
    [medicines],
  );
  const expiringMedicines = useMemo(() => {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + 30);
    return medicines.filter((item) => {
      if (!item.expiryDate) {
        return false;
      }
      const expiryDate = new Date(item.expiryDate);
      return expiryDate.getTime() <= threshold.getTime();
    });
  }, [medicines]);
  const todayDispenses = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const fromPrescriptions = prescriptions.filter((item) => item.createdAt.slice(0, 10) === todayKey);
    const fromDirect = directDispenses.filter((item) => item.dispensedAt.slice(0, 10) === todayKey);
    return { fromPrescriptions, fromDirect };
  }, [directDispenses, prescriptions]);

  async function loadPharmacyWorkspace() {
    setLoading(true);
    setError("");

    try {
      const [nextPatients, medicinesPayload, prescriptionsPayload, movementsPayload, directPayload] =
        await Promise.all([
          fetchPatients(),
          fetchJson<{ data?: MedicineRecord[] }>("/api/pharmacy/medicines"),
          fetchJson<{ data?: PrescriptionRecord[] }>("/api/pharmacy/prescriptions"),
          fetchJson<{ data?: StockMovementRecord[] }>("/api/pharmacy/stock-movements"),
          fetchJson<{ data?: DirectDispenseRecord[] }>("/api/pharmacy/direct-dispense"),
        ]);

      setPatients(nextPatients);
      setMedicines(medicinesPayload.data ?? []);
      setPrescriptions(prescriptionsPayload.data ?? []);
      setMovements(movementsPayload.data ?? []);
      setDirectDispenses(directPayload.data ?? []);
    } catch (loadFailure) {
      setError(loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل وحدة الصيدلية.");
    } finally {
      setLoading(false);
    }
  }

  function resetMedicineForm() {
    setMedicineForm(defaultMedicineForm);
    setEditingMedicineId(null);
  }

  function resetDispenseForms() {
    setDirectForm(defaultDirectDispenseForm);
    setRegisteredForm(defaultRegisteredDispense);
    setSelectedDirectMedicines({});
    setSelectedRegisteredMedicines({});
  }

  function updateMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    medicineId: number,
    field: keyof SelectedMedicineDraft,
    value: string,
  ) {
    setter((current) => ({
      ...current,
      [medicineId]: {
        ...current[medicineId],
        [field]: value,
      },
    }));
  }

  function removeMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    medicineId: number,
  ) {
    setter((current) => {
      const next = { ...current };
      delete next[medicineId];
      return next;
    });
  }

  function addMedicineDraft(
    setter: React.Dispatch<React.SetStateAction<Record<number, SelectedMedicineDraft>>>,
    option?: SmartSelectOption,
  ) {
    if (!option) {
      return;
    }

    const medicineId = Number(option.value);
    setter((current) => {
      if (current[medicineId]) {
        return current;
      }
      return {
        ...current,
        [medicineId]: {
          medicineId,
          quantity: "1",
          unitPrice: String(option.metadata?.defaultPrice ?? 0),
          dosage: "",
          duration: "",
          instructions: "",
        },
      };
    });
  }

  async function createMedicineOption(values: Record<string, string>) {
    const payload = await postJson<{ data?: MedicineRecord }>("/api/pharmacy/medicines", {
      name: values.name,
      category: values.category,
      unit: values.unit,
      defaultPrice: values.defaultPrice,
      stockQuantity: values.stockQuantity,
      minStockAlert: values.minStockAlert,
      expiryDate: values.expiryDate,
      supplier: values.supplier,
      notes: values.notes,
    });

    const medicine = payload.data;
    if (!medicine) {
      return null;
    }

    setMedicines((current) => [...current, medicine].sort((a, b) => a.name.localeCompare(b.name, "ar")));

    return {
      value: String(medicine.id),
      label: medicine.name,
      description: `${medicine.unit || "وحدة"} - متوفر ${medicine.stockQuantity}`,
      metadata: {
        defaultPrice: medicine.defaultPrice,
        stockQuantity: medicine.stockQuantity,
        unit: medicine.unit,
        category: medicine.category,
      },
    } satisfies SmartSelectOption;
  }

  async function handleSaveMedicine() {
    if (!medicineForm.name.trim()) {
      toast.error("بيانات الدواء ناقصة", "اسم الدواء مطلوب.");
      return;
    }

    setSaving(true);
    try {
      if (editingMedicineId) {
        await putJson(`/api/pharmacy/medicines/${editingMedicineId}`, {
          name: medicineForm.name,
          category: medicineForm.category,
          unit: medicineForm.unit,
          defaultPrice: medicineForm.defaultPrice,
          minStockAlert: medicineForm.minStockAlert,
          expiryDate: medicineForm.expiryDate,
          supplier: medicineForm.supplier,
          notes: medicineForm.notes,
          active: medicineForm.active,
        });
        toast.success("تم تحديث الدواء", "تم حفظ التعديلات على بيانات الدواء.");
      } else {
        await postJson("/api/pharmacy/medicines", {
          name: medicineForm.name,
          category: medicineForm.category,
          unit: medicineForm.unit,
          defaultPrice: medicineForm.defaultPrice,
          stockQuantity: medicineForm.stockQuantity,
          minStockAlert: medicineForm.minStockAlert,
          expiryDate: medicineForm.expiryDate,
          supplier: medicineForm.supplier,
          notes: medicineForm.notes,
        });
        toast.success("تمت إضافة الدواء", "تمت إضافة الدواء إلى المخزون بنجاح.");
      }
      resetMedicineForm();
      await loadPharmacyWorkspace();
    } catch (submitError) {
      toast.error(
        "تعذر حفظ الدواء",
        submitError instanceof Error ? submitError.message : "حدث خطأ أثناء حفظ الدواء.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStockAdjustment() {
    if (!stockForm.medicineId || !stockForm.quantity) {
      toast.error("بيانات المخزون ناقصة", "اختر الدواء وحدد الكمية.");
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/stock-movements", {
        medicineId: Number(stockForm.medicineId),
        type: stockForm.type,
        quantity: Number(stockForm.quantity),
        reason: stockForm.reason,
      });
      setStockForm(defaultStockForm);
      toast.success("تم تحديث المخزون", "تم تسجيل حركة المخزون بنجاح.");
      await loadPharmacyWorkspace();
    } catch (submitError) {
      toast.error(
        "تعذر تحديث المخزون",
        submitError instanceof Error ? submitError.message : "فشل تسجيل حركة المخزون.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRegisteredDispense() {
    if (!selectedPatient || !selectedCase) {
      toast.error("بيانات المريض ناقصة", "اختر المريض والملف العلاجي أولًا.");
      return;
    }

    const rows = Object.values(selectedRegisteredMedicines);
    if (rows.length === 0) {
      toast.error("لا توجد أدوية محددة", "اختر دواء واحدًا على الأقل قبل صرف العلاج.");
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/prescriptions", {
        caseId: selectedCase.id,
        patientId: selectedPatient.id,
        doctorName: selectedCase.doctor || null,
        diagnosis: selectedCase.disease?.name || selectedCase.caseType || null,
        notes: `صرف من مركز الصيدلية للمريض ${selectedPatient.fullName}`,
        items: rows.map((row) => {
          const medicine = medicines.find((item) => item.id === row.medicineId);
          const quantity = Number(row.quantity || 1);
          const unitPrice = Number(row.unitPrice || 0);
          return {
            medicineId: row.medicineId,
            medicineName: medicine?.name || `دواء #${row.medicineId}`,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
            dosage: row.dosage,
            duration: row.duration,
            instructions: row.instructions,
          };
        }),
      });
      toast.success("تم صرف العلاج", "تم خصم المخزون وربط العلاج بملف المريض.");
      resetDispenseForms();
      await loadPharmacyWorkspace();
    } catch (submitError) {
      toast.error(
        "تعذر صرف العلاج",
        submitError instanceof Error ? submitError.message : "فشل صرف العلاج للمريض.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDirectDispense() {
    if (!directForm.patientName.trim()) {
      toast.error("بيانات الصرف ناقصة", "اسم المريض مطلوب للصرف المباشر.");
      return;
    }

    const rows = Object.values(selectedDirectMedicines);
    if (rows.length === 0) {
      toast.error("لا توجد أدوية محددة", "اختر دواء واحدًا على الأقل قبل الصرف المباشر.");
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/direct-dispense", {
        patientName: directForm.patientName,
        patientPhone: directForm.patientPhone,
        age: directForm.age,
        diagnosis: directForm.diagnosis,
        notes: directForm.notes,
        items: rows.map((row) => {
          const medicine = medicines.find((item) => item.id === row.medicineId);
          const quantity = Number(row.quantity || 1);
          const unitPrice = Number(row.unitPrice || 0);
          return {
            medicineId: row.medicineId,
            medicineName: medicine?.name || `دواء #${row.medicineId}`,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
          };
        }),
      });
      toast.success("تم الصرف المباشر", "تم تسجيل الصرف المباشر دون ربطه بمالية المرضى.");
      resetDispenseForms();
      await loadPharmacyWorkspace();
    } catch (submitError) {
      toast.error(
        "تعذر الصرف المباشر",
        submitError instanceof Error ? submitError.message : "فشل تسجيل الصرف المباشر.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEditMedicine(medicine: MedicineRecord) {
    setEditingMedicineId(medicine.id);
    setActivePanel("medicine");
    setMedicineForm({
      name: medicine.name,
      category: medicine.category || "",
      unit: medicine.unit || "",
      defaultPrice: String(medicine.defaultPrice || 0),
      stockQuantity: String(medicine.stockQuantity || 0),
      minStockAlert: String(medicine.minStockAlert || 0),
      expiryDate: medicine.expiryDate ? new Date(medicine.expiryDate).toISOString().slice(0, 10) : "",
      supplier: medicine.supplier || "",
      notes: medicine.notes || "",
      active: medicine.active,
    });
  }

  if (!canView) {
    return (
      <ProtectedPage section="pharmacy">
        <div className="page-shell">
          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-center text-rose-200">
            ليس لديك صلاحية لعرض وحدة الصيدلية.
          </div>
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="pharmacy">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-4xl">
              <p className="text-sm font-bold text-[var(--accent-strong)]">مركز الصيدلية</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">الأدوية والمخزون والصرف العلاجي</h1>
              <p className="mt-4 leading-8 text-[var(--muted)]">
                شاشة موحدة لإدارة الأدوية والمخزون، وصرف العلاج لملف مريض مسجل أو صرف مباشر لمريض غير مسجل، مع تتبع يومي واضح.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ActionButton active={activePanel === "registered"} onClick={() => setActivePanel("registered")}>
                صرف لمريض مسجل
              </ActionButton>
              <ActionButton active={activePanel === "direct"} onClick={() => setActivePanel("direct")}>
                صرف مباشر
              </ActionButton>
              <ActionButton active={activePanel === "medicine"} onClick={() => setActivePanel("medicine")}>
                إدارة الأدوية
              </ActionButton>
              <ActionButton active={activePanel === "stock"} onClick={() => setActivePanel("stock")}>
                تحديث المخزون
              </ActionButton>
            </div>
          </div>
        </section>

        {loading ? <LoadingBlock label="جارٍ تحميل وحدة الصيدلية..." /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        {!loading && !error ? (
          <>
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <MetricCard title="إجمالي الأدوية" value={String(medicines.length)} />
              <MetricCard title="أدوية منخفضة الكمية" value={String(lowStockMedicines.length)} tone="warning" />
              <MetricCard title="قريبة من الانتهاء" value={String(expiringMedicines.length)} tone="danger" />
              <MetricCard
                title="سجل صرف اليوم"
                value={String(todayDispenses.fromPrescriptions.length + todayDispenses.fromDirect.length)}
              />
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="glass-panel p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-black">المخزون الدوائي</h2>
                    <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                      راقب المخزون، الأدوية منخفضة الكمية، والأدوية القريبة من الانتهاء من نفس الشاشة.
                    </p>
                  </div>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="بحث باسم الدواء أو المورد"
                    className={`${inputClassName} max-w-sm`}
                  />
                </div>

                {filteredMedicines.length === 0 ? (
                  <div className="mt-6">
                    <EmptyState
                      title="لا توجد أدوية"
                      description="أضف أول دواء إلى المخزون أو عدّل الفلترة الحالية."
                    />
                  </div>
                ) : (
                  <div className="mt-6 grid gap-4 md:grid-cols-2">
                    {filteredMedicines.map((medicine) => (
                      <article key={medicine.id} className="rounded-[1.6rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3 className="text-lg font-black">{medicine.name}</h3>
                            <p className="mt-1 text-sm text-[var(--muted)]">
                              {medicine.category || "دواء عام"} - {medicine.unit || "وحدة"}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {medicine.stockQuantity <= medicine.minStockAlert ? (
                              <Badge tone="warning">مخزون منخفض</Badge>
                            ) : null}
                            {isExpiringSoon(medicine.expiryDate) ? <Badge tone="danger">قريب الانتهاء</Badge> : null}
                            {!medicine.active ? <Badge tone="neutral">غير نشط</Badge> : null}
                          </div>
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <InfoCard label="الكمية" value={String(medicine.stockQuantity)} />
                          <InfoCard label="حد التنبيه" value={String(medicine.minStockAlert)} />
                          <InfoCard label="السعر الافتراضي" value={formatCurrency(medicine.defaultPrice)} />
                          <InfoCard label="المورد" value={medicine.supplier || "-"} />
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3">
                          {canEdit ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditMedicine(medicine)}
                                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-2 text-sm font-bold"
                              >
                                تعديل
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActivePanel("stock");
                                  setStockForm((current) => ({ ...current, medicineId: String(medicine.id) }));
                                }}
                                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-2 text-sm font-bold"
                              >
                                تحديث المخزون
                              </button>
                            </>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-panel p-6">
                {activePanel === "medicine" ? (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">{editingMedicineId ? "تعديل دواء" : "إضافة دواء"}</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">أضف دواء جديدًا أو عدّل بيانات دواء موجود.</p>
                    </div>
                    <div className="grid gap-4">
                      <Field label="اسم الدواء">
                        <input value={medicineForm.name} onChange={(event) => setMedicineForm((current) => ({ ...current, name: event.target.value }))} className={inputClassName} />
                      </Field>
                      <div className="grid gap-4 md:grid-cols-2">
                        <Field label="التصنيف">
                          <input value={medicineForm.category} onChange={(event) => setMedicineForm((current) => ({ ...current, category: event.target.value }))} className={inputClassName} />
                        </Field>
                        <Field label="الوحدة">
                          <input value={medicineForm.unit} onChange={(event) => setMedicineForm((current) => ({ ...current, unit: event.target.value }))} className={inputClassName} />
                        </Field>
                        <Field label="السعر الافتراضي">
                          <input type="number" value={medicineForm.defaultPrice} onChange={(event) => setMedicineForm((current) => ({ ...current, defaultPrice: event.target.value }))} className={inputClassName} />
                        </Field>
                        <Field label="الكمية الحالية">
                          <input type="number" value={medicineForm.stockQuantity} onChange={(event) => setMedicineForm((current) => ({ ...current, stockQuantity: event.target.value }))} className={inputClassName} disabled={editingMedicineId !== null} />
                        </Field>
                        <Field label="حد التنبيه">
                          <input type="number" value={medicineForm.minStockAlert} onChange={(event) => setMedicineForm((current) => ({ ...current, minStockAlert: event.target.value }))} className={inputClassName} />
                        </Field>
                        <Field label="تاريخ الانتهاء">
                          <input type="date" value={medicineForm.expiryDate} onChange={(event) => setMedicineForm((current) => ({ ...current, expiryDate: event.target.value }))} className={inputClassName} />
                        </Field>
                      </div>
                      <Field label="المورد">
                        <input value={medicineForm.supplier} onChange={(event) => setMedicineForm((current) => ({ ...current, supplier: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="ملاحظات">
                        <textarea rows={4} value={medicineForm.notes} onChange={(event) => setMedicineForm((current) => ({ ...current, notes: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                      <button type="button" onClick={resetMedicineForm} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-5 py-3 text-sm font-bold">
                        إلغاء
                      </button>
                      <button type="button" disabled={saving || (!canCreate && !canEdit)} onClick={() => void handleSaveMedicine()} className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60">
                        {saving ? "جارٍ الحفظ..." : editingMedicineId ? "حفظ التعديلات" : "إضافة الدواء"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {activePanel === "stock" ? (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">تحديث المخزون</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">إدخال كمية جديدة أو صرف يدوي أو تصحيح مخزون.</p>
                    </div>
                    <SmartSelectWithCreate
                      label="الدواء"
                      value={stockForm.medicineId}
                      options={medicineOptions}
                      onSelect={(nextValue) => setStockForm((current) => ({ ...current, medicineId: nextValue }))}
                      canCreate={canCreate}
                      createLabel="إضافة دواء جديد"
                      createFields={[
                        { id: "name", label: "اسم الدواء", required: true },
                        { id: "category", label: "التصنيف" },
                        { id: "unit", label: "الوحدة" },
                        { id: "defaultPrice", label: "السعر الافتراضي", type: "number" },
                        { id: "stockQuantity", label: "الكمية الحالية", type: "number" },
                        { id: "minStockAlert", label: "حد التنبيه", type: "number" },
                        { id: "supplier", label: "المورد" },
                        { id: "notes", label: "ملاحظات", type: "textarea" },
                      ]}
                      onCreate={createMedicineOption}
                    />
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="نوع الحركة">
                        <select value={stockForm.type} onChange={(event) => setStockForm((current) => ({ ...current, type: event.target.value as StockFormState["type"] }))} className={inputClassName}>
                          <option value="IN">إدخال كمية</option>
                          <option value="OUT">صرف / إخراج</option>
                          <option value="ADJUSTMENT">تصحيح مخزون</option>
                        </select>
                      </Field>
                      <Field label="الكمية">
                        <input type="number" value={stockForm.quantity} onChange={(event) => setStockForm((current) => ({ ...current, quantity: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>
                    <Field label="السبب">
                      <input value={stockForm.reason} onChange={(event) => setStockForm((current) => ({ ...current, reason: event.target.value }))} className={inputClassName} />
                    </Field>
                    <button type="button" disabled={saving || !canEdit} onClick={() => void handleStockAdjustment()} className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60">
                      {saving ? "جارٍ التحديث..." : "حفظ حركة المخزون"}
                    </button>
                  </div>
                ) : null}

                {activePanel === "registered" ? (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">صرف علاج لمريض مسجل</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">اختر المريض وملفه العلاجي الحالي ثم اصرف أكثر من دواء من المخزون.</p>
                    </div>
                    <Field label="المريض">
                      <select
                        value={registeredForm.patientId}
                        onChange={(event) =>
                          setRegisteredForm({ patientId: event.target.value, caseId: "" })
                        }
                        className={inputClassName}
                      >
                        <option value="">اختر المريض</option>
                        {patients.map((patient) => (
                          <option key={patient.id} value={patient.id}>
                            {patient.fullName}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="الملف العلاجي">
                      <select
                        value={registeredForm.caseId}
                        onChange={(event) =>
                          setRegisteredForm((current) => ({ ...current, caseId: event.target.value }))
                        }
                        className={inputClassName}
                        disabled={!selectedPatient || (selectedPatient.cases?.length ?? 0) === 0}
                      >
                        <option value="">اختر الملف العلاجي</option>
                        {(selectedPatient?.cases ?? []).map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.disease?.name || item.caseType} - {item.hospital || "بدون مستشفى"}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {selectedPatient && (selectedPatient.cases?.length ?? 0) === 0 ? (
                      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
                        يجب فتح ملف علاجي أولًا قبل صرف العلاج.
                        <Link href={`/patients/${selectedPatient.id}`} className="mr-2 font-black underline">
                          فتح ملف المريض
                        </Link>
                      </div>
                    ) : null}
                    <SmartSelectWithCreate
                      label="إضافة دواء إلى الوصفة"
                      value=""
                      options={medicineOptions}
                      onSelect={(_, option) => addMedicineDraft(setSelectedRegisteredMedicines, option)}
                      onCreate={createMedicineOption}
                      canCreate={canCreate}
                      createLabel="إضافة دواء جديد"
                      createFields={[
                        { id: "name", label: "اسم الدواء", required: true },
                        { id: "category", label: "التصنيف" },
                        { id: "unit", label: "الوحدة" },
                        { id: "defaultPrice", label: "السعر الافتراضي", type: "number" },
                        { id: "stockQuantity", label: "الكمية الحالية", type: "number" },
                        { id: "minStockAlert", label: "حد التنبيه", type: "number" },
                        { id: "supplier", label: "المورد" },
                        { id: "notes", label: "ملاحظات", type: "textarea" },
                      ]}
                    />
                    <MedicineDraftList
                      drafts={selectedRegisteredMedicines}
                      medicines={medicines}
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedRegisteredMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedRegisteredMedicines, medicineId)}
                    />
                    <button type="button" disabled={saving || !canCreate} onClick={() => void handleRegisteredDispense()} className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60">
                      {saving ? "جارٍ الصرف..." : "حفظ صرف العلاج"}
                    </button>
                  </div>
                ) : null}

                {activePanel === "direct" ? (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">صرف مباشر</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">صرف لمريض غير مسجل بدون ربطه بمالية المرضى.</p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="اسم المريض">
                        <input value={directForm.patientName} onChange={(event) => setDirectForm((current) => ({ ...current, patientName: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="الهاتف">
                        <input value={directForm.patientPhone} onChange={(event) => setDirectForm((current) => ({ ...current, patientPhone: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="العمر">
                        <input value={directForm.age} onChange={(event) => setDirectForm((current) => ({ ...current, age: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="التشخيص / سبب الصرف">
                        <input value={directForm.diagnosis} onChange={(event) => setDirectForm((current) => ({ ...current, diagnosis: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>
                    <Field label="ملاحظات">
                      <textarea rows={3} value={directForm.notes} onChange={(event) => setDirectForm((current) => ({ ...current, notes: event.target.value }))} className={inputClassName} />
                    </Field>
                    <SmartSelectWithCreate
                      label="إضافة دواء إلى الصرف المباشر"
                      value=""
                      options={medicineOptions}
                      onSelect={(_, option) => addMedicineDraft(setSelectedDirectMedicines, option)}
                      onCreate={createMedicineOption}
                      canCreate={canCreate}
                      createLabel="إضافة دواء جديد"
                      createFields={[
                        { id: "name", label: "اسم الدواء", required: true },
                        { id: "category", label: "التصنيف" },
                        { id: "unit", label: "الوحدة" },
                        { id: "defaultPrice", label: "السعر الافتراضي", type: "number" },
                        { id: "stockQuantity", label: "الكمية الحالية", type: "number" },
                        { id: "minStockAlert", label: "حد التنبيه", type: "number" },
                        { id: "supplier", label: "المورد" },
                        { id: "notes", label: "ملاحظات", type: "textarea" },
                      ]}
                    />
                    <MedicineDraftList
                      drafts={selectedDirectMedicines}
                      medicines={medicines}
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedDirectMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedDirectMedicines, medicineId)}
                      compact
                    />
                    <button type="button" disabled={saving || !canCreate} onClick={() => void handleDirectDispense()} className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60">
                      {saving ? "جارٍ الصرف..." : "حفظ الصرف المباشر"}
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="grid gap-6 xl:grid-cols-2">
              <div className="glass-panel p-6">
                <h2 className="text-2xl font-black">الوصفات اليوم</h2>
                <p className="mt-2 text-sm text-[var(--muted)]">الوصفات المرتبطة بملفات المرضى المسجلين.</p>
                {todayDispenses.fromPrescriptions.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState title="لا توجد وصفات اليوم" description="ستظهر هنا وصفات المرضى المسجلين بعد الصرف." />
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {todayDispenses.fromPrescriptions.map((prescription) => (
                      <article key={prescription.id} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="font-black">{prescription.patient?.fullName || `مريض #${prescription.patientId}`}</h3>
                            <p className="mt-1 text-sm text-[var(--muted)]">{prescription.diagnosis || "بدون تشخيص"}</p>
                          </div>
                          <Link href={`/patients/${prescription.patientId}`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold">
                            فتح الملف
                          </Link>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(prescription.items ?? []).map((item) => (
                            <span key={item.id} className="rounded-full border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-1 text-xs font-bold">
                              {item.medicineName} × {item.quantity}
                            </span>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-panel p-6">
                <h2 className="text-2xl font-black">الصرف المباشر اليوم</h2>
                <p className="mt-2 text-sm text-[var(--muted)]">سجل منفصل لا يدخل في مالية المرضى أو الحالات.</p>
                {todayDispenses.fromDirect.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState title="لا يوجد صرف مباشر اليوم" description="ستظهر هنا سجلات الصرف المباشر غير المرتبطة بملف علاجي." />
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {todayDispenses.fromDirect.map((item) => (
                      <article key={item.id} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="font-black">{item.patientName}</h3>
                            <p className="mt-1 text-sm text-[var(--muted)]">{item.diagnosis || "بدون تشخيص"}</p>
                          </div>
                          <div className="text-sm font-black text-[var(--accent-strong)]">{formatCurrency(item.total)}</div>
                        </div>
                        <p className="mt-2 text-sm text-[var(--muted)]">
                          {item.medicineName} × {item.quantity}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="glass-panel p-6">
              <h2 className="text-2xl font-black">آخر حركات المخزون</h2>
              {movements.length === 0 ? (
                <div className="mt-5">
                  <EmptyState title="لا توجد حركات مخزون" description="ستظهر هنا آخر عمليات الإدخال والصرف والتصحيح." />
                </div>
              ) : (
                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {movements.slice(0, 12).map((movement) => (
                    <article key={movement.id} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-black">{movement.medicine?.name || `دواء #${movement.medicineId}`}</h3>
                        <Badge tone={movement.type === "OUT" ? "danger" : movement.type === "IN" ? "success" : "warning"}>
                          {movement.type}
                        </Badge>
                      </div>
                      <p className="mt-2 text-sm text-[var(--muted)]">الكمية: {movement.quantity}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">{movement.reason || "بدون سبب"}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </ProtectedPage>
  );
}

function MedicineDraftList({
  drafts,
  medicines,
  onUpdate,
  onRemove,
  compact = false,
}: {
  drafts: Record<number, SelectedMedicineDraft>;
  medicines: MedicineRecord[];
  onUpdate: (medicineId: number, field: keyof SelectedMedicineDraft, value: string) => void;
  onRemove: (medicineId: number) => void;
  compact?: boolean;
}) {
  const items = Object.values(drafts);

  if (items.length === 0) {
    return (
      <EmptyState
        title="لا توجد أدوية مختارة"
        description="اختر دواء واحدًا أو أكثر ليظهر هنا قبل حفظ الصرف."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((row) => {
        const medicine = medicines.find((item) => item.id === row.medicineId);
        const total = Number(row.quantity || 0) * Number(row.unitPrice || 0);

        return (
          <div key={row.medicineId} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-black">{medicine?.name || `دواء #${row.medicineId}`}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {medicine?.unit || "وحدة"} - متوفر {medicine?.stockQuantity ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemove(row.medicineId)}
                className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200"
              >
                إزالة
              </button>
            </div>

            <div className={`grid gap-3 ${compact ? "md:grid-cols-3 xl:grid-cols-4" : "md:grid-cols-2 xl:grid-cols-6"}`}>
              <Field label="الكمية">
                <input type="number" value={row.quantity} onChange={(event) => onUpdate(row.medicineId, "quantity", event.target.value)} className={inputClassName} />
              </Field>
              <Field label="السعر">
                <input type="number" value={row.unitPrice} onChange={(event) => onUpdate(row.medicineId, "unitPrice", event.target.value)} className={inputClassName} />
              </Field>
              {!compact ? (
                <>
                  <Field label="الجرعة">
                    <input value={row.dosage} onChange={(event) => onUpdate(row.medicineId, "dosage", event.target.value)} className={inputClassName} />
                  </Field>
                  <Field label="مدة الاستخدام">
                    <input value={row.duration} onChange={(event) => onUpdate(row.medicineId, "duration", event.target.value)} className={inputClassName} />
                  </Field>
                  <Field label="التعليمات">
                    <input value={row.instructions} onChange={(event) => onUpdate(row.medicineId, "instructions", event.target.value)} className={inputClassName} />
                  </Field>
                </>
              ) : null}
              <InfoCard label="الإجمالي" value={formatCurrency(total)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActionButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
        active
          ? "bg-[var(--accent)] text-slate-950"
          : "border border-[var(--border-color)] bg-[var(--surface-2)]"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[var(--text-soft)]">{label}</span>
      {children}
    </label>
  );
}

function MetricCard({
  title,
  value,
  tone = "neutral",
}: {
  title: string;
  value: string;
  tone?: "neutral" | "warning" | "danger";
}) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2
        className={`mt-3 text-3xl font-black ${
          tone === "danger"
            ? "text-rose-300"
            : tone === "warning"
              ? "text-amber-300"
              : "text-[var(--text)]"
        }`}
      >
        {value}
      </h2>
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] p-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-sm font-black">{value}</p>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
      {message}
    </div>
  );
}

function Badge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "neutral" | "success" | "warning" | "danger";
}) {
  const className =
    tone === "danger"
      ? "border-rose-500/20 bg-rose-500/10 text-rose-200"
      : tone === "warning"
        ? "border-amber-400/20 bg-amber-400/10 text-amber-100"
        : tone === "success"
          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
          : "border-[var(--border-color)] bg-[var(--surface-3)]";

  return <span className={`rounded-full border px-3 py-1 text-xs font-bold ${className}`}>{children}</span>;
}

async function fetchJson<T>(url: string) {
  const response = await fetch(url, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json; charset=utf-8",
    },
  });

  const payload = (await response.json()) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر جلب البيانات.");
  }

  return payload;
}

async function postJson<T = { message?: string }>(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر حفظ البيانات.");
  }

  return payload;
}

async function putJson<T = { message?: string }>(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "PUT",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر تحديث البيانات.");
  }

  return payload;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function isExpiringSoon(value?: string | null) {
  if (!value) {
    return false;
  }
  const expiryDate = new Date(value);
  const threshold = new Date();
  threshold.setDate(threshold.getDate() + 30);
  return expiryDate.getTime() <= threshold.getTime();
}
