"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import DataTable from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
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
  patient?: { id: number; fullName?: string | null } | null;
  patientCase?: { id: number; caseType?: string | null; status?: string | null } | null;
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
  medicine?: { id: number; name: string } | null;
  createdBy?: { name?: string | null } | null;
  patientCase?: { id: number; patient?: { id: number; fullName?: string | null } | null } | null;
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
  type: "IN" | "ADJUSTMENT";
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
type ResponseEnvelope = { error?: string; message?: string };
type PaginationMeta = { page: number; take: number; total: number; totalPages: number };
type MedicinesPayload = { data?: MedicineRecord[]; meta?: PaginationMeta & { categories?: string[] } };
type PrescriptionsPayload = { data?: PrescriptionRecord[]; meta?: PaginationMeta };
type MovementsPayload = { data?: StockMovementRecord[]; meta?: PaginationMeta };
type DirectDispensesPayload = { data?: DirectDispenseRecord[]; meta?: PaginationMeta };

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
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text)] outline-none transition focus:border-[var(--accent)]/60";

export default function PharmacyPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [medicines, setMedicines] = useState<MedicineRecord[]>([]);
  const [medicineCatalog, setMedicineCatalog] = useState<MedicineRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [directDispenses, setDirectDispenses] = useState<DirectDispenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState<ActionPanel>("registered");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [showExpiringOnly, setShowExpiringOnly] = useState(false);
  const [medicinePage, setMedicinePage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const [medicinesMeta, setMedicinesMeta] = useState<PaginationMeta>({
    page: 1,
    take: 12,
    total: 0,
    totalPages: 1,
  });
  const [movementsMeta, setMovementsMeta] = useState<PaginationMeta>({
    page: 1,
    take: 12,
    total: 0,
    totalPages: 1,
  });
  const [categoriesMeta, setCategoriesMeta] = useState<string[]>([]);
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
  const canDispense = canCreate;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);

    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void loadWorkspace({
      includePatients: true,
      includeCatalog: true,
      includeRecords: true,
      includeMovements: true,
      includeMedicines: true,
    });
  }, []);

  useEffect(() => {
    void loadWorkspace({ includeMedicines: true });
  }, [categoryFilter, debouncedSearch, medicinePage, showExpiringOnly, showLowStockOnly]);

  useEffect(() => {
    void loadWorkspace({ includeMovements: true });
  }, [movementPage]);

  useEffect(() => {
    setMedicinePage(1);
  }, [categoryFilter, debouncedSearch, showExpiringOnly, showLowStockOnly]);

  const patientOptions = useMemo<SmartSelectOption[]>(
    () =>
      patients.map((patient) => ({
        value: String(patient.id),
        label: patient.fullName,
        description: [
          patient.phone || "",
          (patient.cases?.length ?? 0) > 0 ? `ملفات علاجية: ${patient.cases?.length ?? 0}` : "بدون ملف علاجي",
        ]
          .filter(Boolean)
          .join(" - "),
      })),
    [patients],
  );

  const selectedPatient = useMemo(
    () => patients.find((item) => String(item.id) === registeredForm.patientId) ?? null,
    [patients, registeredForm.patientId],
  );

  const selectedCase = useMemo(
    () =>
      selectedPatient?.cases?.find((item) => String(item.id) === registeredForm.caseId) ?? null,
    [selectedPatient, registeredForm.caseId],
  );

  // --- Budget tracking for registered dispense ---
  const draftTotal = useMemo(
    () =>
      Object.values(selectedRegisteredMedicines).reduce((sum, draft) => {
        const qty = Number(draft.quantity || 0);
        const price = Number(draft.unitPrice || 0);
        return sum + qty * price;
      }, 0),
    [selectedRegisteredMedicines],
  );

  const budgetExceeded = useMemo(() => {
    if (!selectedCase) return false;
    const remaining = Number(selectedCase.remainingAmount || 0);
    return draftTotal > 0 && draftTotal > remaining;
  }, [selectedCase, draftTotal]);

  const medicineOptions = useMemo<SmartSelectOption[]>(
    () =>
      medicineCatalog
        .filter((item) => item.active)
        .map((item) => ({
          value: String(item.id),
          label: item.name,
          description: `${item.unit || "وحدة"} - متاح ${item.stockQuantity}`,
          metadata: {
            defaultPrice: item.defaultPrice,
            stockQuantity: item.stockQuantity,
            unit: item.unit,
            category: item.category,
            supplier: item.supplier,
          },
        })),
    [medicineCatalog],
  );

  const categories = useMemo(() => categoriesMeta, [categoriesMeta]);

  const lowStockMedicines = useMemo(
    () => medicineCatalog.filter((item) => item.stockQuantity <= item.minStockAlert),
    [medicineCatalog],
  );

  const expiringMedicines = useMemo(
    () => medicineCatalog.filter((item) => isExpiringSoon(item.expiryDate)),
    [medicineCatalog],
  );

  const expiredMedicines = useMemo(
    () => medicineCatalog.filter((item) => isExpired(item.expiryDate)),
    [medicineCatalog],
  );

  const filteredMedicines = medicines;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayPrescriptions = useMemo(
    () => prescriptions.filter((item) => item.createdAt.slice(0, 10) === todayKey),
    [prescriptions, todayKey],
  );
  const todayDirectDispenses = useMemo(
    () => directDispenses.filter((item) => item.dispensedAt.slice(0, 10) === todayKey),
    [directDispenses, todayKey],
  );
  const todayPrescriptionCost = useMemo(
    () =>
      todayPrescriptions.reduce(
        (sum, prescription) =>
          sum +
          (prescription.items ?? []).reduce((itemsSum, item) => itemsSum + Number(item.total || 0), 0),
        0,
      ),
    [todayPrescriptions],
  );
  const todayDirectCost = useMemo(
    () => todayDirectDispenses.reduce((sum, item) => sum + Number(item.total || 0), 0),
    [todayDirectDispenses],
  );

  async function loadWorkspace(options?: {
    includePatients?: boolean;
    includeCatalog?: boolean;
    includeRecords?: boolean;
    includeMovements?: boolean;
    includeMedicines?: boolean;
  }) {
    const {
      includePatients = false,
      includeCatalog = false,
      includeRecords = false,
      includeMovements = false,
      includeMedicines = false,
    } = options ?? {};

    setLoading(true);
    setError("");

    try {
      const medicinesQuery = new URLSearchParams({
        page: String(medicinePage),
        take: String(medicinesMeta.take),
      });
      if (debouncedSearch) medicinesQuery.set("q", debouncedSearch);
      if (categoryFilter !== "all") medicinesQuery.set("category", categoryFilter);
      if (showLowStockOnly) medicinesQuery.set("lowStock", "1");
      if (showExpiringOnly) medicinesQuery.set("expiring", "1");

      const [nextPatients, medicinesPayload, catalogPayload, prescriptionsPayload, movementsPayload, directPayload] =
        await Promise.all([
          includePatients ? fetchPatients() : Promise.resolve(null),
          includeMedicines ? fetchJson<MedicinesPayload>(`/api/pharmacy/medicines?${medicinesQuery.toString()}`) : Promise.resolve(null),
          includeCatalog ? fetchJson<MedicinesPayload>("/api/pharmacy/medicines?forOptions=1&activeOnly=1&take=200") : Promise.resolve(null),
          includeRecords ? fetchJson<PrescriptionsPayload>("/api/pharmacy/prescriptions?page=1&take=12") : Promise.resolve(null),
          includeMovements ? fetchJson<MovementsPayload>(`/api/pharmacy/stock-movements?page=${movementPage}&take=${movementsMeta.take}`) : Promise.resolve(null),
          includeRecords ? fetchJson<DirectDispensesPayload>("/api/pharmacy/direct-dispense?page=1&take=12") : Promise.resolve(null),
        ]);

      if (nextPatients) {
        setPatients(nextPatients);
      }
      if (medicinesPayload) {
        setMedicines(medicinesPayload.data ?? []);
        setMedicinesMeta((current) => ({
          page: medicinesPayload.meta?.page ?? current.page,
          take: medicinesPayload.meta?.take ?? current.take,
          total: medicinesPayload.meta?.total ?? current.total,
          totalPages: medicinesPayload.meta?.totalPages ?? current.totalPages,
        }));
        setCategoriesMeta(medicinesPayload.meta?.categories ?? []);
      }
      if (catalogPayload) {
        setMedicineCatalog(catalogPayload.data ?? []);
      }
      if (prescriptionsPayload) {
        setPrescriptions(prescriptionsPayload.data ?? []);
      }
      if (movementsPayload) {
        setMovements(movementsPayload.data ?? []);
        setMovementsMeta((current) => ({
          page: movementsPayload.meta?.page ?? current.page,
          take: movementsPayload.meta?.take ?? current.take,
          total: movementsPayload.meta?.total ?? current.total,
          totalPages: movementsPayload.meta?.totalPages ?? current.totalPages,
        }));
      }
      if (directPayload) {
        setDirectDispenses(directPayload.data ?? []);
      }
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
    setRegisteredForm(defaultRegisteredDispense);
    setDirectForm(defaultDirectDispenseForm);
    setSelectedRegisteredMedicines({});
    setSelectedDirectMedicines({});
  }

  function addMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    option?: SmartSelectOption,
  ) {
    if (!option) {
      return;
    }

    const medicineId = Number(option.value);
    if (!medicineId) {
      return;
    }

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
      description: `${medicine.unit || "وحدة"} - متاح ${medicine.stockQuantity}`,
      metadata: {
        defaultPrice: medicine.defaultPrice,
        stockQuantity: medicine.stockQuantity,
        unit: medicine.unit,
        category: medicine.category,
        supplier: medicine.supplier,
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
        toast.success("تمت إضافة دواء", "تمت إضافة الدواء إلى مخزون الصيدلية.");
      }

      resetMedicineForm();
      await loadWorkspace({ includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true });
    } catch (submitError) {
      toast.error(
        "تعذر حفظ الدواء",
        submitError instanceof Error ? submitError.message : "تعذر حفظ بيانات الدواء.",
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
      await loadWorkspace({ includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true });
    } catch (submitError) {
      toast.error(
        "تعذر تحديث المخزون",
        submitError instanceof Error ? submitError.message : "تعذر تسجيل حركة المخزون.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRegisteredDispense() {
    if (!selectedPatient) {
      toast.error("بيانات المريض ناقصة", "يجب اختيار المريض أولًا.");
      return;
    }

    if (!selectedPatient.cases || selectedPatient.cases.length === 0) {
      toast.error(
        "لا يوجد ملف علاجي",
        "يجب فتح ملف علاجي للمريض قبل صرف العلاج",
      );
      return;
    }

    if (!selectedCase) {
      toast.error("بيانات الحالة ناقصة", "اختر الملف العلاجي المطلوب.");
      return;
    }

    const rows = Object.values(selectedRegisteredMedicines);
    if (rows.length === 0) {
      toast.error("لا توجد أدوية محددة", "اختر دواء واحدًا على الأقل.");
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/prescriptions", {
        caseId: selectedCase.id,
        patientId: selectedPatient.id,
        doctorName: selectedCase.doctor || null,
        diagnosis: selectedCase.disease?.name || selectedCase.caseType || null,
        notes: `صرف علاج من مركز الصيدلية للمريض ${selectedPatient.fullName}`,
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

      toast.success("تم صرف العلاج", "تم ربط العلاج بالحالة وتحديث المخزون والمالية.");
      resetDispenseForms();
      await loadWorkspace({ includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true });
    } catch (submitError) {
      toast.error(
        "تعذر صرف العلاج",
        submitError instanceof Error ? submitError.message : "تعذر صرف العلاج للمريض.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDirectDispense() {
    if (!directForm.patientName.trim()) {
      toast.error("بيانات الصرف ناقصة", "اسم المريض مطلوب.");
      return;
    }

    const rows = Object.values(selectedDirectMedicines);
    if (rows.length === 0) {
      toast.error("لا توجد أدوية محددة", "اختر دواء واحدًا على الأقل.");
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

      toast.success("تم الصرف المباشر", "تم تسجيل الصرف المباشر دون ربطه بملف مرضى.");
      resetDispenseForms();
      await loadWorkspace({ includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true });
    } catch (submitError) {
      toast.error(
        "تعذر الصرف المباشر",
        submitError instanceof Error ? submitError.message : "تعذر تسجيل الصرف المباشر.",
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
      expiryDate: medicine.expiryDate ? medicine.expiryDate.slice(0, 10) : "",
      supplier: medicine.supplier || "",
      notes: medicine.notes || "",
      active: medicine.active,
    });
  }

  function handleOpenStockPanel(medicine: MedicineRecord) {
    setActivePanel("stock");
    setStockForm({
      medicineId: String(medicine.id),
      type: "IN",
      quantity: "",
      reason: "",
    });
  }

  async function handleToggleMedicine(medicine: MedicineRecord) {
    setSaving(true);
    try {
      await putJson(`/api/pharmacy/medicines/${medicine.id}`, {
        active: !medicine.active,
        name: medicine.name,
        category: medicine.category,
        unit: medicine.unit,
        defaultPrice: medicine.defaultPrice,
        minStockAlert: medicine.minStockAlert,
        expiryDate: medicine.expiryDate ? medicine.expiryDate.slice(0, 10) : "",
        supplier: medicine.supplier,
        notes: medicine.notes,
      });
      toast.success(
        medicine.active ? "تم تعطيل الدواء" : "تم تفعيل الدواء",
        `تم تحديث حالة ${medicine.name}.`,
      );
      await loadWorkspace({ includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true });
    } catch (submitError) {
      toast.error(
        "تعذر تحديث حالة الدواء",
        submitError instanceof Error ? submitError.message : "تعذر تحديث حالة الدواء.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!canView) {
    return (
      <ProtectedPage section="pharmacy">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <ErrorBanner message="ليس لديك صلاحية لعرض وحدة الصيدلية." />
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="pharmacy">
      <div className="page-shell space-y-3">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">���� ��������</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">����� ������ �������� ������ �������.</p>
          </div>
            <div className="flex flex-wrap gap-3">
              {canCreate ? (
                <button
                  type="button"
                  onClick={() => {
                    resetMedicineForm();
                    setActivePanel("medicine");
                  }}
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950"
                >
                  إضافة دواء
                </button>
              ) : null}
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setActivePanel("stock")}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black"
                >
                  تعديل مخزون
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {error ? <ErrorBanner message={error} /> : null}

        {loading ? (
          <LoadingBlock label="جارٍ تحميل مركز الصيدلية..." />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-2 sm:grid-cols-2 xl:grid-cols-6">
              <MetricCard title="إجمالي الأدوية" value={String(medicines.length)} />
              <MetricCard title="منخفضة المخزون" value={String(lowStockMedicines.length)} tone="warning" />
              <MetricCard title="قرب الانتهاء" value={String(expiringMedicines.length)} tone="warning" />
              <MetricCard title="وصفات اليوم" value={String(todayPrescriptions.length)} />
              <MetricCard title="تكلفة صرف اليوم" value={formatCurrency(todayPrescriptionCost)} />
              <MetricCard title="صرف مباشر اليوم" value={String(todayDirectDispenses.length)} tone="danger" />
            </section>

            <section className="grid gap-4 xl:grid-cols-3">
              <AlertPanel
                title="تنبيهات المخزون"
                tone={lowStockMedicines.length > 0 ? "warning" : "neutral"}
                items={lowStockMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: `المتاح ${item.stockQuantity} - حد التنبيه ${item.minStockAlert}`,
                }))}
                emptyText="لا توجد أدوية منخفضة المخزون."
              />
              <AlertPanel
                title="تنبيهات الانتهاء"
                tone={expiringMedicines.length > 0 ? "warning" : "neutral"}
                items={expiringMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: item.expiryDate ? `ينتهي في ${formatDate(item.expiryDate)}` : "بدون تاريخ",
                }))}
                emptyText="لا توجد أدوية قريبة الانتهاء."
              />
              <AlertPanel
                title="أدوية منتهية"
                tone={expiredMedicines.length > 0 ? "danger" : "neutral"}
                items={expiredMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: item.expiryDate ? `انتهت في ${formatDate(item.expiryDate)}` : "منتهية",
                }))}
                emptyText="لا توجد أدوية منتهية الصلاحية."
              />
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <div className="glass-panel p-4 sm:p-5 lg:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-lg font-black sm:text-2xl">����� �������</h2>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                      بحث، فلترة، تعديل، وتعطيل أو تفعيل الأدوية من نفس اللوحة.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <FilterChip
                      active={showLowStockOnly}
                      onClick={() => setShowLowStockOnly((current) => !current)}
                    >
                      منخفض المخزون
                    </FilterChip>
                    <FilterChip
                      active={showExpiringOnly}
                      onClick={() => setShowExpiringOnly((current) => !current)}
                    >
                      قريب الانتهاء
                    </FilterChip>
                  </div>
                </div>

                <div className="mt-5">
                  <SmartFilterBar
                    searchQuery={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="ابحث بالاسم أو التصنيف أو المورد"
                    filters={[
                      {
                        key: "category",
                        label: "كل التصنيفات",
                        value: categoryFilter,
                        onChange: setCategoryFilter,
                        options: categories.map((cat) => ({ value: cat, label: cat })),
                      },
                    ]}
                  />
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
                  <span>
                    عرض <span className="font-black text-[var(--text)]">{filteredMedicines.length}</span> من أصل{" "}
                    <span className="font-black text-[var(--text)]">{medicinesMeta.total}</span>
                  </span>
                  <span>
                    الصفحة <span className="font-black text-[var(--text)]">{medicinesMeta.page}</span> /{" "}
                    <span className="font-black text-[var(--text)]">{medicinesMeta.totalPages}</span>
                  </span>
                </div>

                {filteredMedicines.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState
                      title="لا توجد أدوية مطابقة"
                      description="غيّر شروط البحث أو أضف دواء جديدًا إلى الصيدلية."
                    />
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {filteredMedicines.map((medicine) => (
                      <MedicineCard
                        key={medicine.id}
                        medicine={medicine}
                        canEdit={canEdit}
                        saving={saving}
                        onEdit={() => handleEditMedicine(medicine)}
                        onStock={() => handleOpenStockPanel(medicine)}
                        onToggle={() => void handleToggleMedicine(medicine)}
                      />
                    ))}
                  </div>
                )}
                <PaginationControls
                  page={medicinesMeta.page}
                  totalPages={medicinesMeta.totalPages}
                  totalItems={medicinesMeta.total}
                  rangeStart={medicinesMeta.total === 0 ? 0 : (medicinesMeta.page - 1) * medicinesMeta.take + 1}
                  rangeEnd={Math.min(medicinesMeta.page * medicinesMeta.take, medicinesMeta.total)}
                  onPageChange={setMedicinePage}
                  onNext={() => setMedicinePage((current) => Math.min(current + 1, medicinesMeta.totalPages))}
                  onPrevious={() => setMedicinePage((current) => Math.max(current - 1, 1))}
                />
              </div>

              <div className="glass-panel p-4 sm:p-5 lg:p-6">
                <div className="flex flex-wrap gap-2">
                  <ActionButton active={activePanel === "registered"} onClick={() => setActivePanel("registered")}>
                    صرف لمريض مسجل
                  </ActionButton>
                  <ActionButton active={activePanel === "direct"} onClick={() => setActivePanel("direct")}>
                    صرف مباشر
                  </ActionButton>
                  <ActionButton active={activePanel === "medicine"} onClick={() => setActivePanel("medicine")}>
                    إدارة دواء
                  </ActionButton>
                  <ActionButton active={activePanel === "stock"} onClick={() => setActivePanel("stock")}>
                    المخزون
                  </ActionButton>
                </div>

                {activePanel === "medicine" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">
                        {editingMedicineId ? "تعديل دواء" : "إضافة دواء"}
                      </h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        كل دواء يحتوي على السعر والوحدة والمخزون وحد التنبيه وتاريخ الانتهاء.
                      </p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="اسم الدواء">
                        <input value={medicineForm.name} onChange={(event) => setMedicineForm((current) => ({ ...current, name: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="التصنيف">
                        <input value={medicineForm.category} onChange={(event) => setMedicineForm((current) => ({ ...current, category: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="الوحدة">
                        <input value={medicineForm.unit} onChange={(event) => setMedicineForm((current) => ({ ...current, unit: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="السعر الافتراضي">
                        <input type="number" value={medicineForm.defaultPrice} onChange={(event) => setMedicineForm((current) => ({ ...current, defaultPrice: event.target.value }))} className={inputClassName} />
                      </Field>
                      {!editingMedicineId ? (
                        <Field label="الكمية الحالية">
                          <input type="number" value={medicineForm.stockQuantity} onChange={(event) => setMedicineForm((current) => ({ ...current, stockQuantity: event.target.value }))} className={inputClassName} />
                        </Field>
                      ) : (
                        <InfoCard label="المخزون الحالي" value={medicineForm.stockQuantity || "0"} />
                      )}
                      <Field label="حد التنبيه">
                        <input type="number" value={medicineForm.minStockAlert} onChange={(event) => setMedicineForm((current) => ({ ...current, minStockAlert: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="تاريخ الانتهاء">
                        <input type="date" value={medicineForm.expiryDate} onChange={(event) => setMedicineForm((current) => ({ ...current, expiryDate: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label="المورد">
                        <input value={medicineForm.supplier} onChange={(event) => setMedicineForm((current) => ({ ...current, supplier: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>

                    <Field label="ملاحظات">
                      <textarea rows={3} value={medicineForm.notes} onChange={(event) => setMedicineForm((current) => ({ ...current, notes: event.target.value }))} className={inputClassName} />
                    </Field>

                    {editingMedicineId ? (
                      <label className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={medicineForm.active}
                          onChange={(event) => setMedicineForm((current) => ({ ...current, active: event.target.checked }))}
                        />
                        نشط
                      </label>
                    ) : null}

                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                      {editingMedicineId ? (
                        <button
                          type="button"
                          onClick={resetMedicineForm}
                          className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-bold"
                        >
                          إلغاء التعديل
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={saving || !canCreate}
                        onClick={() => void handleSaveMedicine()}
                        className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                      >
                        {saving ? "جارٍ الحفظ..." : editingMedicineId ? "حفظ التعديل" : "إضافة الدواء"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {activePanel === "stock" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">تعديل المخزون</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        يسجل حركة مخزون واضحة ويظهر أثرها في سجل الحركات مباشرة.
                      </p>
                    </div>

                    <Field label="الدواء">
                      <select
                        value={stockForm.medicineId}
                        onChange={(event) => setStockForm((current) => ({ ...current, medicineId: event.target.value }))}
                        className={inputClassName}
                      >
                        <option value="">اختر الدواء</option>
                        {medicines.map((medicine) => (
                          <option key={medicine.id} value={medicine.id}>
                            {medicine.name} - المتاح {medicine.stockQuantity}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label="نوع الحركة">
                        <select
                          value={stockForm.type}
                          onChange={(event) =>
                            setStockForm((current) => ({
                              ...current,
                              type: event.target.value as StockFormState["type"],
                            }))
                          }
                          className={inputClassName}
                        >
                          <option value="IN">إضافة مخزون</option>
                          <option value="ADJUSTMENT">تعديل يدوي</option>
                        </select>
                      </Field>
                      <Field label={stockForm.type === "ADJUSTMENT" ? "الكمية الجديدة" : "الكمية"}>
                        <input
                          type="number"
                          value={stockForm.quantity}
                          onChange={(event) => setStockForm((current) => ({ ...current, quantity: event.target.value }))}
                          className={inputClassName}
                        />
                      </Field>
                    </div>

                    <Field label="سبب الحركة">
                      <textarea
                        rows={3}
                        value={stockForm.reason}
                        onChange={(event) => setStockForm((current) => ({ ...current, reason: event.target.value }))}
                        className={inputClassName}
                      />
                    </Field>

                    <button
                      type="button"
                      disabled={saving || !canEdit}
                      onClick={() => void handleStockAdjustment()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? "جارٍ الحفظ..." : "حفظ حركة المخزون"}
                    </button>
                  </div>
                ) : null}

                {activePanel === "registered" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">صرف علاج لمريض مسجل</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        اختر المريض ثم ملفه العلاجي ثم أضف أكثر من دواء في وصفة واحدة.
                      </p>
                    </div>

                    <SmartSelectWithCreate
                      label="بحث عن مريض"
                      value={registeredForm.patientId}
                      options={patientOptions}
                      onSelect={(value) =>
                        setRegisteredForm({
                          patientId: value,
                          caseId: "",
                        })
                      }
                    />

                    {selectedPatient ? (
                      selectedPatient.cases && selectedPatient.cases.length > 0 ? (
                        <Field label="الملف العلاجي">
                          <select
                            value={registeredForm.caseId}
                            onChange={(event) =>
                              setRegisteredForm((current) => ({
                                ...current,
                                caseId: event.target.value,
                              }))
                            }
                            className={inputClassName}
                          >
                            <option value="">اختر الحالة</option>
                            {selectedPatient.cases.map((item) => (
                              <option key={item.id} value={item.id}>
                                {(item.disease?.name || item.caseType || "حالة علاجية")} - {item.status}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ) : (
                        <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
                          <p>يجب فتح ملف علاجي للمريض قبل صرف العلاج</p>
                          <Link
                            href={`/patients/${selectedPatient.id}`}
                            className="mt-3 inline-flex rounded-xl border border-amber-300/30 px-4 py-2 font-bold"
                          >
                            فتح ملف المريض
                          </Link>
                        </div>
                      )
                    ) : null}

                    {/* ── Budget Panel: shows when a case is selected ───── */}
                    {selectedCase ? (
                      <CaseBudgetPanel
                        approvedAmount={Number(selectedCase.approvedAmount || 0)}
                        spentAmount={Number(selectedCase.spentAmount || 0)}
                        remainingAmount={Number(selectedCase.remainingAmount || 0)}
                        draftTotal={draftTotal}
                        exceeded={budgetExceeded}
                      />
                    ) : null}

                    <SmartSelectWithCreate
                      label="إضافة دواء إلى الوصفة"
                      value=""
                      options={medicineOptions}
                      canCreate={canCreate}
                      createLabel="إضافة دواء جديد"
                      createFields={[
                        { id: "name", label: "اسم الدواء", required: true },
                        { id: "category", label: "التصنيف" },
                        { id: "unit", label: "الوحدة" },
                        { id: "defaultPrice", label: "السعر الافتراضي", type: "number" },
                        { id: "stockQuantity", label: "الكمية الحالية", type: "number" },
                        { id: "minStockAlert", label: "حد التنبيه", type: "number" },
                        { id: "expiryDate", label: "تاريخ الانتهاء" },
                        { id: "supplier", label: "المورد" },
                        { id: "notes", label: "ملاحظات", type: "textarea" },
                      ]}
                      onSelect={(_, option) => addMedicineDraft(setSelectedRegisteredMedicines, option)}
                      onCreate={createMedicineOption}
                    />

                    <MedicineDraftList
                      drafts={selectedRegisteredMedicines}
                      medicines={medicines}
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedRegisteredMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedRegisteredMedicines, medicineId)}
                    />

                    <button
                      type="button"
                      disabled={saving || !canDispense || budgetExceeded}
                      onClick={() => void handleRegisteredDispense()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? "جارٍ الصرف..." : budgetExceeded ? "تجاوز سقف الاعتماد — لا يمكن الصرف" : "حفظ صرف العلاج"}
                    </button>
                  </div>
                ) : null}

                {activePanel === "direct" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">صرف مباشر لمريض غير مسجل</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        الصرف المباشر مستقل ولا يدخل في مالية المرضى أو الحالات.
                      </p>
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
                      onSelect={(_, option) => addMedicineDraft(setSelectedDirectMedicines, option)}
                      onCreate={createMedicineOption}
                    />

                    <MedicineDraftList
                      drafts={selectedDirectMedicines}
                      medicines={medicines}
                      compact
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedDirectMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedDirectMedicines, medicineId)}
                    />

                    <button
                      type="button"
                      disabled={saving || !canDispense}
                      onClick={() => void handleDirectDispense()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? "جارٍ الصرف..." : "حفظ الصرف المباشر"}
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="grid gap-6 xl:grid-cols-3">
              <RecordsPanel
                title="وصفات اليوم"
                description="الوصفات المرتبطة بملفات المرضى."
                emptyTitle="لا توجد وصفات اليوم"
                emptyDescription="ستظهر هنا وصفات المرضى المسجلين بعد الصرف."
              >
                {todayPrescriptions.map((prescription) => (
                  <MobileListCard key={prescription.id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">
                          {prescription.patient?.fullName || `مريض #${prescription.patientId}`}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {prescription.diagnosis || "بدون تشخيص"}
                        </p>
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
                  </MobileListCard>
                ))}
              </RecordsPanel>

              <RecordsPanel
                title="الصرف المباشر اليوم"
                description="سجل مستقل لا يدخل في مالية المرضى."
                emptyTitle="لا يوجد صرف مباشر اليوم"
                emptyDescription="سيظهر هنا سجل الصرف المباشر بعد تنفيذ أول عملية."
              >
                {todayDirectDispenses.map((item) => (
                  <MobileListCard key={item.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">{item.patientName}</h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {item.diagnosis || "بدون تشخيص"}
                        </p>
                      </div>
                      <div className="text-sm font-black text-[var(--accent-strong)]">
                        {formatCurrency(item.total)}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      {item.medicineName} × {item.quantity}
                    </p>
                  </MobileListCard>
                ))}
              </RecordsPanel>

              <RecordsPanel
                title="حركات المخزون الأخيرة"
                description="تظهر الإضافات والتعديلات والصرف الدوائي."
                emptyTitle="لا توجد حركات مخزون"
                emptyDescription="سيظهر هنا سجل المخزون بعد أول حركة."
              >
                {movements.length > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-3 text-sm text-[var(--muted)]">
                  <span>
                    عرض <span className="font-black text-[var(--text)]">{movements.length}</span> من أصل{" "}
                    <span className="font-black text-[var(--text)]">{movementsMeta.total}</span>
                  </span>
                  <span>
                    الصفحة <span className="font-black text-[var(--text)]">{movementsMeta.page}</span> /{" "}
                    <span className="font-black text-[var(--text)]">{movementsMeta.totalPages}</span>
                  </span>
                </div>
                {movements.map((movement) => (
                  <MobileListCard key={movement.id}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-black">
                        {movement.medicine?.name || `دواء #${movement.medicineId}`}
                      </h3>
                      <Badge
                        tone={
                          movement.type === "OUT"
                            ? "danger"
                            : movement.type === "IN"
                              ? "success"
                              : "warning"
                        }
                      >
                        {movement.type}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">الكمية: {movement.quantity}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{movement.reason || "بدون سبب"}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(movement.createdAt)}</p>
                  </MobileListCard>
                ))}
                <PaginationControls
                  page={movementsMeta.page}
                  totalPages={movementsMeta.totalPages}
                  totalItems={movementsMeta.total}
                  rangeStart={movementsMeta.total === 0 ? 0 : (movementsMeta.page - 1) * movementsMeta.take + 1}
                  rangeEnd={Math.min(movementsMeta.page * movementsMeta.take, movementsMeta.total)}
                  onPageChange={setMovementPage}
                  onNext={() => setMovementPage((current) => Math.min(current + 1, movementsMeta.totalPages))}
                  onPrevious={() => setMovementPage((current) => Math.max(current - 1, 1))}
                />
                  </>
                ) : null}
              </RecordsPanel>
            </section>
          </>
        )}
      </div>
    </ProtectedPage>
  );
}

function MedicineCard({
  medicine,
  canEdit,
  saving,
  onEdit,
  onStock,
  onToggle,
}: {
  medicine: MedicineRecord;
  canEdit: boolean;
  saving: boolean;
  onEdit: () => void;
  onStock: () => void;
  onToggle: () => void;
}) {
  return (
    <MobileListCard
      title={medicine.name}
      subtitle={[medicine.category || "", medicine.unit || ""].filter(Boolean).join(" � ") || "���� �����"}
      meta={`������� ${medicine.stockQuantity} � ����� ${formatCurrency(medicine.defaultPrice)}`}
      statusBadge={
        <div className="flex flex-wrap gap-1">
          <Badge tone={medicine.active ? "success" : "neutral"}>
            {medicine.active ? "���" : "��� ���"}
          </Badge>
          {isExpired(medicine.expiryDate) ? <Badge tone="danger">�����</Badge> : null}
          {!isExpired(medicine.expiryDate) && isExpiringSoon(medicine.expiryDate) ? (
            <Badge tone="warning">���� ��������</Badge>
          ) : null}
        </div>
      }
      primaryAction={
        canEdit ? (
          <button type="button" onClick={onEdit} className="rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-black text-slate-950">
            �����
          </button>
        ) : undefined
      }
      details={
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <InfoCard label="�������" value={String(medicine.stockQuantity)} />
            <InfoCard label="�� �������" value={String(medicine.minStockAlert)} />
            <InfoCard label="�����" value={formatCurrency(medicine.defaultPrice)} />
            <InfoCard label="��������" value={medicine.expiryDate ? formatDate(medicine.expiryDate) : "-"} />
          </div>

          {medicine.supplier || medicine.notes ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] p-3 text-xs text-[var(--muted)]">
              {medicine.supplier ? <p>������: {medicine.supplier}</p> : null}
              {medicine.notes ? <p className="mt-1">{medicine.notes}</p> : null}
            </div>
          ) : null}

          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onStock} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold">
                ����� �����
              </button>
              <button type="button" disabled={saving} onClick={onToggle} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold disabled:opacity-60">
                {medicine.active ? "�����" : "�����"}
              </button>
            </div>
          ) : null}
        </>
      }
    />
  );
}

function RecordsPanel({
  title,
  description,
  emptyTitle,
  emptyDescription,
  children,
}: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
}) {
  const items = (Array.isArray(children) ? children : [children]).filter(
    (item) => item !== null && item !== false && item !== undefined,
  );
  return (
    <div className="glass-panel p-4 sm:p-5 lg:p-6">
      <h2 className="text-lg font-black sm:text-2xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{description}</p>
      {items.length === 0 ? (
        <div className="mt-5">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <div className="mt-5 space-y-3">{items}</div>
      )}
    </div>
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
        description="اختر دواء واحدًا أو أكثر ليظهر هنا قبل الحفظ."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((row) => {
        const medicine = medicines.find((item) => item.id === row.medicineId);
        const total = Number(row.quantity || 0) * Number(row.unitPrice || 0);
        const available = Number(medicine?.stockQuantity ?? 0);
        const requested = Number(row.quantity || 0);
        const exceedsStock = requested > available;

        return (
          <div key={row.medicineId} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-black">{medicine?.name || `دواء #${row.medicineId}`}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {medicine?.unit || "وحدة"} - متاح {available}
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

            {exceedsStock ? (
              <div className="mb-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                الكمية المطلوبة أكبر من المتاح في المخزون.
              </div>
            ) : null}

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

function AlertPanel({
  title,
  tone,
  items,
  emptyText,
}: {
  title: string;
  tone: "neutral" | "warning" | "danger";
  items: Array<{ key: number; title: string; text: string }>;
  emptyText: string;
}) {
  return (
    <div className="glass-panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-black">{title}</h2>
        <Badge tone={tone}>{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--muted)]">{emptyText}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.key} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
              <p className="font-black">{item.title}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.text}</p>
            </div>
          ))}
        </div>
      )}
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

function FilterChip({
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
      className={`rounded-full px-4 py-2 text-sm font-bold transition ${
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
    <div className="glass-panel p-4">
      <p className="text-[11px] text-[var(--muted)] compact-clamp-2">{title}</p>
      <h2
        className={`mt-2 text-lg font-black sm:text-2xl ${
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
      <p className="text-[11px] text-[var(--muted)]">{label}</p>
      <p className="mt-1 compact-clamp-2 text-sm font-black">{value}</p>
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

async function readResponseBody<T>(response: Response) {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T & ResponseEnvelope;
  }

  const text = await response.text();
  return {
    message: text.trim() || `Request failed with status ${response.status}`,
  } as T & ResponseEnvelope;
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

  const payload = await readResponseBody<T>(response);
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

  const payload = await readResponseBody<T>(response);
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

  const payload = await readResponseBody<T>(response);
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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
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

function isExpired(value?: string | null) {
  if (!value) {
    return false;
  }

  return new Date(value).getTime() < new Date().setHours(0, 0, 0, 0);
}

// ── CaseBudgetPanel ──────────────────────────────────────────────────────────
// Displays the treatment approval budget for the selected patient case.
// Pure display — no API calls, no schema changes, no financial logic touched.
function CaseBudgetPanel({
  approvedAmount,
  spentAmount,
  remainingAmount,
  draftTotal,
  exceeded,
}: {
  approvedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  draftTotal: number;
  exceeded: boolean;
}) {
  const fmt = (v: number) =>
    new Intl.NumberFormat("ar-YE", {
      style: "currency",
      currency: "YER",
      maximumFractionDigits: 0,
    }).format(Number(v || 0));

  const spendRatio =
    approvedAmount > 0
      ? Math.min(100, Math.round((spentAmount / approvedAmount) * 100))
      : 0;

  const afterDraft = remainingAmount - draftTotal;

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 text-sm ${
        exceeded
          ? "border-red-500/40 bg-red-500/10"
          : remainingAmount === 0
            ? "border-amber-400/30 bg-amber-400/10"
            : "border-[var(--border-color)] bg-[var(--surface-2)]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-black text-[var(--text)]">رصيد الاعتماد العلاجي</p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-black ${
            exceeded
              ? "bg-red-500/20 text-red-300"
              : remainingAmount <= 0
                ? "bg-amber-400/20 text-amber-300"
                : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {exceeded ? "تجاوز السقف" : remainingAmount <= 0 ? "مستنفد" : "ضمن الحد"}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
        <div
          className={`h-full rounded-full transition-all ${exceeded ? "bg-red-500" : "bg-[var(--accent)]"}`}
          style={{ width: `${spendRatio}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-2 py-2">
          <p className="text-[10px] text-[var(--muted)]">الاعتماد</p>
          <p className="mt-1 font-black text-[var(--text)]">{fmt(approvedAmount)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-2 py-2">
          <p className="text-[10px] text-[var(--muted)]">المصروف</p>
          <p className="mt-1 font-black text-amber-300">{fmt(spentAmount)}</p>
        </div>
        <div
          className={`rounded-xl border px-2 py-2 ${
            remainingAmount <= 0
              ? "border-red-500/30 bg-red-500/10"
              : "border-emerald-500/30 bg-emerald-500/10"
          }`}
        >
          <p className="text-[10px] text-[var(--muted)]">المتبقي</p>
          <p
            className={`mt-1 font-black ${
              remainingAmount <= 0 ? "text-red-300" : "text-emerald-300"
            }`}
          >
            {fmt(remainingAmount)}
          </p>
        </div>
      </div>

      {/* Draft total row */}
      {draftTotal > 0 ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
            exceeded
              ? "border-red-500/40 bg-red-500/10 text-red-300"
              : "border-[var(--border-color)] bg-[var(--surface-3)] text-[var(--muted)]"
          }`}
        >
          <span>إجمالي الوصفة الحالية</span>
          <span className="font-black">{fmt(draftTotal)}</span>
        </div>
      ) : null}

      {exceeded ? (
        <p className="text-xs font-bold text-red-300">
          ⚠ الوصفة الحالية ({fmt(draftTotal)}) تتجاوز الرصيد المتبقي ({fmt(remainingAmount)}) بمقدار {fmt(draftTotal - remainingAmount)}.
          يُمنع الصرف حتى تراجع الكمية أو تحصل على اعتماد إضافي.
        </p>
      ) : draftTotal > 0 && afterDraft >= 0 ? (
        <p className="text-xs text-[var(--muted)]">
          الرصيد بعد هذا الصرف: <span className="font-black text-emerald-300">{fmt(afterDraft)}</span>
        </p>
      ) : null}
    </div>
  );
}

