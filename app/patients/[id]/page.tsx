"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/feedback/empty-state";
import TreatmentInvoice from "@/components/invoices/treatment-invoice";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import CaseStatusActions from "@/components/shared/CaseStatusActions";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import { fetchAttachments, fetchPatientById } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { usePrintSettings } from "@/hooks/use-print-settings";
import type { AttachmentRecord } from "@/types/attachment";
import type { ReferenceOptionRecord, ReferenceOptionType } from "@/types/reference-option";

type PatientApproval = {
  id: number;
  approvalNumber?: string;
  type: string;
  amount: number;
  dayLimit?: number | null;
  includedServices?: string | null;
  notes?: string | null;
  status?: string;
  approvedBy?: { name: string } | null;
  createdAt: string;
};

type PatientExpense = {
  id: number;
  category: string;
  description?: string | null;
  amount?: number;
  quantity: number;
  total: number;
  source?: string | null;
  paidTo?: string | null;
  notes?: string | null;
  sourceLabel?: string | null;
  spentBy?: { id?: number; name?: string | null } | null;
  account?: { id?: number; code?: string | null; name?: string | null } | null;
  costCenter?: { id?: number; code?: string | null; name?: string | null } | null;
  transactionId?: number | null;
  service?: { name: string } | null;
  createdAt: string;
};

type PatientService = {
  id: number;
  customName?: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  date: string;
  service: {
    id: number;
    name: string;
    category: string;
    defaultPrice: number;
  };
};

type PatientTimeline = {
  id: number;
  action: string;
  description?: string | null;
  createdAt: string;
  createdBy?: { name: string } | null;
};

type PatientTreatment = {
  id: number;
  createdAt: string;
  diagnosis?: string | null;
  notes?: string | null;
  createdBy?: { name?: string | null } | null;
  items?: Array<{
    id: number;
    medicineName?: string | null;
    medicationName?: string | null;
    medicine?: string | null;
    medicineUnit?: string | null;
    quantity?: number | null;
    unitPrice?: number | null;
    total?: number | null;
    dosage?: string | null;
    duration?: string | null;
    instructions?: string | null;
  }>;
};

type CaseFinancialDetails = {
  caseId: number;
  patientId: number;
  patientName: string;
  summary: {
    totalApproved: number;
    totalSpent: number;
    remaining: number;
    surplus: number;
    overrun: number;
    spendPercentage: number;
    financialStatus: string;
    hasOpenApproval: boolean;
  };
  approvals: PatientApproval[];
  expenses: PatientExpense[];
  distribution: Array<{
    category: string;
    total: number;
  }>;
};

type PatientCase = {
  id: number;
  status: string;
  caseType: string;
  hospital?: string | null;
  doctor?: string | null;
  sponsor?: string | null;
  estimatedCost: number;
  approvedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  disease?: { id: number; name: string } | null;
  approvals?: PatientApproval[];
  expenses?: PatientExpense[];
  services?: PatientService[];
  timelines?: PatientTimeline[];
  prescriptions?: PatientTreatment[];
  createdAt: string;
};

type PatientDetails = {
  id: number;
  fullName: string;
  photoUrl?: string | null;
  patientPhotoId?: number | null;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  city?: string | null;
  companionName?: string | null;
  companionPhone?: string | null;
  notes?: string | null;
  cases?: PatientCase[];
};

type MedicineCatalogItem = {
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

type CaseFormState = {
  diseaseId: string;
  disease: string;
  hospital: string;
  doctor: string;
  caseType: string;
  estimatedCost: string;
  sponsor: string;
  notes: string;
};

type ApprovalFormState = {
  type: string;
  amount: string;
  includedServices: string;
  dayLimit: string;
  notes: string;
};

type SelectedServiceDraft = {
  serviceId: number;
  quantity: string;
  unitPrice: string;
  discount: string;
  notes: string;
};

type NoteFormState = {
  note: string;
};

type SelectedMedicineDraft = {
  medicineId: number;
  quantity: string;
  dosage: string;
  duration: string;
  instructions: string;
  unitPrice: string;
};

type ComposerMode =
  | "case"
  | "service"
  | "medication"
  | "approval"
  | "attachment"
  | "note"
  | "photo"
  | null;
type TabId = "summary" | "report" | "services" | "finance" | "treatments" | "attachments" | "timeline";
type ReferenceCollections = Record<ReferenceOptionType, SmartSelectOption[]>;

const patientTabs: Array<{ id: TabId; label: string }> = [
  { id: "report", label: "التقرير" },
  { id: "summary", label: "الملخص" },
  { id: "services", label: "الخدمات اليومية" },
  { id: "finance", label: "المالية والاعتمادات" },
  { id: "treatments", label: "العلاجات" },
  { id: "attachments", label: "المرفقات" },
  { id: "timeline", label: "السجل الزمني" },
];

const approvalTypes = [
  "اعتماد كلي",
  "اعتماد بسقف",
  "اعتماد جزئي",
  "اعتماد يومي",
  "اعتماد مفتوح",
  "اعتماد إضافي",
] as const;

const defaultCaseForm: CaseFormState = {
  diseaseId: "",
  disease: "",
  hospital: "",
  doctor: "",
  caseType: "علاج",
  estimatedCost: "",
  sponsor: "",
  notes: "",
};

const defaultApprovalForm: ApprovalFormState = {
  type: "اعتماد بسقف",
  amount: "",
  includedServices: "",
  dayLimit: "",
  notes: "",
};

const defaultNoteForm: NoteFormState = {
  note: "",
};

const emptyReferenceCollections: ReferenceCollections = {
  hospital: [],
  doctor: [],
  disease: [],
  sponsor: [],
  caseType: [],
  service: [],
};

export default function PatientDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patient, setPatient] = useState<PatientDetails | null>(null);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [caseTreatments, setCaseTreatments] = useState<PatientTreatment[]>([]);
  const [caseFinancialDetails, setCaseFinancialDetails] = useState<CaseFinancialDetails | null>(null);
  const [medicines, setMedicines] = useState<MedicineCatalogItem[]>([]);
  const [references, setReferences] = useState<ReferenceCollections>(emptyReferenceCollections);
  const [loading, setLoading] = useState(true);
  const [referencesLoading, setReferencesLoading] = useState(true);
  const [medicinesLoading, setMedicinesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [referencesError, setReferencesError] = useState("");
  const [medicinesError, setMedicinesError] = useState("");
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("summary");
  const [activeComposer, setActiveComposer] = useState<ComposerMode>(null);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [selectedServices, setSelectedServices] = useState<Record<number, SelectedServiceDraft>>({});
  const [selectedMedicines, setSelectedMedicines] = useState<Record<number, SelectedMedicineDraft>>({});
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm);
  const [caseForm, setCaseForm] = useState(defaultCaseForm);
  const [attachmentCategory, setAttachmentCategory] = useState("medical-report");
  const [attachmentNotes, setAttachmentNotes] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [noteForm, setNoteForm] = useState(defaultNoteForm);
  const [invoicePreviewOpen, setInvoicePreviewOpen] = useState(false);
  const [pendingInvoiceAction, setPendingInvoiceAction] = useState<"print" | "pdf" | null>(null);
  const [invoiceAutoOpenHandled, setInvoiceAutoOpenHandled] = useState(false);
  const invoiceRef = useRef<HTMLElement | null>(null);
  const { settings: printSettings } = usePrintSettings();

  const canCreateCases =
    !!user &&
    (canUserPerform(user, "cases", "create") || canUserPerform(user, "patients", "create"));
  const canManageApprovals =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "create"));
  const canAddServices =
    !!user &&
    (canUserPerform(user, "cases", "create") ||
      canUserPerform(user, "hospitalServices", "create"));
  const canDispenseMedication =
    !!user &&
    canUserPerform(user, "pharmacy", "create");
  const canCreateServiceDefinitions = !!user && canUserPerform(user, "hospitalServices", "create");
  const canCreateMedicines = !!user && canUserPerform(user, "pharmacy", "create");
  const canUploadAttachments =
    !!user &&
    (canUserPerform(user, "attachments", "create") || canUserPerform(user, "cases", "create"));
  const canChangePhoto =
    !!user &&
    (canUserPerform(user, "attachments", "create") ||
      canUserPerform(user, "patients", "create") ||
      canUserPerform(user, "patients", "update"));
  const canAddNotes =
    !!user &&
    (canUserPerform(user, "cases", "create") || canUserPerform(user, "cases", "update"));
  const canManageReferences =
    !!user &&
    (canUserPerform(user, "settings", "create") || canUserPerform(user, "settings", "update"));
  const canEditPrice =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "update"));
  const canViewInvoice =
    !!user &&
    (canUserPerform(user, "finance", "read") || canUserPerform(user, "reports", "read"));
  const canExportInvoice =
    !!user &&
    (canUserPerform(user, "finance", "export") || canUserPerform(user, "reports", "export"));

  const selectedCase = patient?.cases?.find((item) => item.id === activeCaseId) ?? null;
  const servicesByDay = useMemo(
    () => groupServicesByDay(selectedCase?.services ?? []),
    [selectedCase?.services],
  );
  const filteredServiceOptions = useMemo(
    () =>
      references.service.filter((option) =>
        serviceFilter === "all"
          ? true
          : String(option.metadata?.category ?? "")
              .trim()
              .toLowerCase()
              .includes(serviceFilter),
      ),
    [references.service, serviceFilter],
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
            supplier: item.supplier,
            category: item.category,
          },
        })),
    [medicines],
  );
  const fallbackFinancialSummary = buildFinancialSummary(selectedCase);
  const financialSummary = caseFinancialDetails?.summary
    ? {
        approved: caseFinancialDetails.summary.totalApproved,
        spent: caseFinancialDetails.summary.totalSpent,
        remaining: caseFinancialDetails.summary.remaining,
        rawRemaining:
          caseFinancialDetails.summary.totalApproved - caseFinancialDetails.summary.totalSpent,
        spendRatio: caseFinancialDetails.summary.spendPercentage / 100,
        status: caseFinancialDetails.summary.financialStatus,
        warning:
          caseFinancialDetails.summary.financialStatus === "قريب من الانتهاء"
            ? "هذه الحالة قاربت على انتهاء الاعتماد."
            : caseFinancialDetails.summary.financialStatus === "تجاوز السقف"
              ? "هذه الحالة تجاوزت سقف الاعتماد الحالي."
              : "",
        overrun: caseFinancialDetails.summary.overrun,
      }
    : fallbackFinancialSummary;
  const invoiceNumber = useMemo(
    () =>
      selectedCase
        ? `INV-${new Date().getFullYear()}-${selectedCase.id || patient?.id || resolvedParams.id}`
        : "",
    [patient?.id, resolvedParams.id, selectedCase],
  );
  const invoiceDate = useMemo(
    () =>
      new Date().toLocaleDateString("ar-YE", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    [],
  );
  const requestedTab = searchParams.get("tab");
  const requestedInvoice = searchParams.get("invoice");

  useEffect(() => {
    void Promise.all([loadPatient(), loadReferences(), loadMedicines()]);
  }, [resolvedParams.id]);

  useEffect(() => {
    if (!requestedTab) {
      return;
    }

    const allowedTabs = new Set<TabId>(["summary", "report", "services", "finance", "treatments", "attachments", "timeline"]);
    if (allowedTabs.has(requestedTab as TabId)) {
      setActiveTab(requestedTab as TabId);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (requestedInvoice !== "1") {
      setInvoiceAutoOpenHandled(false);
      return;
    }

    if (!selectedCase || !canViewInvoice || invoiceAutoOpenHandled) {
      return;
    }

    setActiveTab("report");
    setInvoicePreviewOpen(true);
    setInvoiceAutoOpenHandled(true);
  }, [canViewInvoice, invoiceAutoOpenHandled, requestedInvoice, selectedCase]);

  useEffect(() => {
    if (!pendingInvoiceAction || !invoicePreviewOpen || !invoiceRef.current) {
      return;
    }

    const action = pendingInvoiceAction;
    const timer = window.setTimeout(() => {
      void runInvoiceOutput(action);
      setPendingInvoiceAction(null);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [invoicePreviewOpen, pendingInvoiceAction]);

  useEffect(() => {
    if (!activeCaseId) {
      setCaseTreatments([]);
      setAttachments([]);
      setCaseFinancialDetails(null);
      return;
    }

    void Promise.all([
      loadTreatments(activeCaseId),
      loadAttachments(activeCaseId),
      loadCaseFinancialDetails(activeCaseId),
    ]);
  }, [activeCaseId]);

  async function loadPatient(preferredCaseId?: number | null) {
    setLoading(true);
    setError("");

    try {
      const nextPatient = (await fetchPatientById(Number(resolvedParams.id))) as PatientDetails;
      setPatient(nextPatient);

      const nextCaseId = preferredCaseId ?? activeCaseId ?? nextPatient.cases?.[0]?.id ?? null;
      setActiveCaseId(nextCaseId);
    } catch (loadFailure) {
      setError(loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل ملف المريض.");
    } finally {
      setLoading(false);
    }
  }

  async function loadReferences() {
    setReferencesLoading(true);
    setReferencesError("");

    try {
      const [hospitals, doctors, diseases, sponsors, caseTypes, services] = await Promise.all([
        fetchReferenceOptions("hospital"),
        fetchReferenceOptions("doctor"),
        fetchReferenceOptions("disease"),
        fetchReferenceOptions("sponsor"),
        fetchReferenceOptions("caseType"),
        fetchReferenceOptions("service"),
      ]);

      setReferences({
        hospital: hospitals,
        doctor: doctors,
        disease: diseases,
        sponsor: sponsors,
        caseType: caseTypes,
        service: services,
      });
    } catch (loadFailure) {
      setReferencesError(
        loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل القوائم الذكية.",
      );
    } finally {
      setReferencesLoading(false);
    }
  }

  async function loadMedicines() {
    setMedicinesLoading(true);
    setMedicinesError("");

    try {
      const payload = await fetchJson<{ data?: MedicineCatalogItem[] }>("/api/pharmacy/medicines");
      setMedicines(payload.data ?? []);
    } catch (loadFailure) {
      setMedicinesError(
        loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل قائمة الأدوية.",
      );
    } finally {
      setMedicinesLoading(false);
    }
  }

  async function loadTreatments(caseId: number) {
    const payload = await fetchJson<{ data?: PatientTreatment[] }>(
      `/api/patient-cases/${caseId}/treatments`,
    );
    setCaseTreatments(payload.data ?? []);
  }

  async function loadAttachments(caseId: number) {
    const records = await fetchAttachments("case", caseId);
    setAttachments(records);
  }

  async function loadCaseFinancialDetails(caseId: number) {
    const payload = await fetchJson<{ data?: CaseFinancialDetails }>(
      `/api/patient-cases/${caseId}/financial-summary`,
    );
    setCaseFinancialDetails(payload.data ?? null);
  }

  const createReference = async (
    type: ReferenceOptionType,
    name: string,
    metadata: Record<string, unknown>,
  ) => {
    const created = await postJson<{ data?: ReferenceOptionRecord }>("/api/reference-options", {
      type,
      name,
      metadata,
    });
    const option = toSmartOption(created.data);
    setReferences((current) => ({
      ...current,
      [type]: mergeOptions(current[type], option),
    }));
    return option;
  };

  const openServiceComposer = (filter: string) => {
    if (!selectedCase) {
      return;
    }
    if (filter === "medication") {
      openMedicationComposer();
      return;
    }
    setServiceFilter(filter);
    setActiveComposer("service");
    setActiveTab("services");
  };

  const openMedicationComposer = () => {
    if (!selectedCase) {
      toast.error("لا يوجد ملف علاجي", "يجب فتح ملف علاجي أولًا قبل صرف العلاج.");
      return;
    }
    setActiveComposer("medication");
    setActiveTab("treatments");
  };

  const addServiceDraft = (option: SmartSelectOption) => {
    const serviceId = Number(option.value);
    if (!serviceId) {
      return;
    }

    setSelectedServices((current) => {
      if (current[serviceId]) {
        return current;
      }

      return {
        ...current,
        [serviceId]: {
          serviceId,
          quantity: "1",
          unitPrice: String(option.metadata?.defaultPrice ?? 0),
          discount: "0",
          notes: "",
        },
      };
    });
  };

  const updateSelectedService = (
    serviceId: number,
    field: keyof SelectedServiceDraft,
    value: string,
  ) => {
    setSelectedServices((current) => ({
      ...current,
      [serviceId]: {
        ...current[serviceId],
        [field]: value,
      },
    }));
  };

  const removeSelectedService = (serviceId: number) => {
    setSelectedServices((current) => {
      const next = { ...current };
      delete next[serviceId];
      return next;
    });
  };

  const addMedicineDraft = (option: SmartSelectOption) => {
    const medicineId = Number(option.value);
    if (!medicineId) {
      return;
    }

    setSelectedMedicines((current) => {
      if (current[medicineId]) {
        return current;
      }

      return {
        ...current,
        [medicineId]: {
          medicineId,
          quantity: "1",
          dosage: "",
          duration: "",
          instructions: "",
          unitPrice: String(option.metadata?.defaultPrice ?? 0),
        },
      };
    });
  };

  const updateSelectedMedicine = (
    medicineId: number,
    field: keyof SelectedMedicineDraft,
    value: string,
  ) => {
    setSelectedMedicines((current) => ({
      ...current,
      [medicineId]: {
        ...current[medicineId],
        [field]: value,
      },
    }));
  };

  const removeSelectedMedicine = (medicineId: number) => {
    setSelectedMedicines((current) => {
      const next = { ...current };
      delete next[medicineId];
      return next;
    });
  };

  const handleCreateCase = async () => {
    if (!patient) {
      return;
    }

    setSaving(true);
    try {
      const payload = await postJson<{ data?: { id: number } }>("/api/patient-cases", {
        patientId: patient.id,
        diseaseId: caseForm.diseaseId ? Number(caseForm.diseaseId) : null,
        disease: caseForm.disease,
        hospital: caseForm.hospital,
        doctor: caseForm.doctor,
        caseType: caseForm.caseType,
        estimatedCost: Number(caseForm.estimatedCost || 0),
        sponsor: caseForm.sponsor,
        notes: caseForm.notes,
        status: "مفتوحة",
      });

      const createdCaseId = payload.data?.id ?? null;
      setCaseForm(defaultCaseForm);
      setActiveComposer(null);
      await loadPatient(createdCaseId);
      if (createdCaseId) {
        await Promise.all([
          loadTreatments(createdCaseId),
          loadAttachments(createdCaseId),
          loadCaseFinancialDetails(createdCaseId),
        ]);
      }
      toast.success("تم فتح ملف علاجي", "أصبح الملف العلاجي الحالي جاهزًا لإضافة الخدمات والاعتمادات.");
    } catch (submitError) {
      toast.error(
        "تعذر فتح الملف العلاجي",
        submitError instanceof Error ? submitError.message : "فشل إنشاء الحالة العلاجية.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddServices = async () => {
    if (!selectedCase) {
      return;
    }

    const rows = Object.values(selectedServices);
    if (rows.length === 0) {
      toast.error("لا توجد خدمات محددة", "اختر خدمة واحدة على الأقل قبل الحفظ.");
      return;
    }

    setSaving(true);
    try {
      await postJson(`/api/case-services`, {
        caseId: selectedCase.id,
        serviceDate,
        services: rows.map((row) => ({
          serviceId: row.serviceId,
          quantity: Number(row.quantity || 1),
          unitPrice: Number(row.unitPrice || 0),
          discount: Number(row.discount || 0),
          source: "internal",
          notes: row.notes,
        })),
      });

      setSelectedServices({});
      setActiveComposer(null);
      await loadPatient(selectedCase.id);
      await Promise.all([
        loadTreatments(selectedCase.id),
        loadAttachments(selectedCase.id),
        loadCaseFinancialDetails(selectedCase.id),
      ]);
      toast.success("تمت إضافة الخدمات", "تم ربط الخدمات اليومية بالمصروفات وتحديث الملخص المالي.");
    } catch (submitError) {
      toast.error(
        "تعذر إضافة الخدمات",
        submitError instanceof Error ? submitError.message : "فشل حفظ الخدمات اليومية.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDispenseMedication = async () => {
    if (!selectedCase || !patient) {
      return;
    }

    const rows = Object.values(selectedMedicines);
    if (rows.length === 0) {
      toast.error("لا توجد أدوية محددة", "اختر دواء واحدًا على الأقل قبل حفظ الوصفة.");
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/prescriptions", {
        caseId: selectedCase.id,
        patientId: patient.id,
        doctorName: selectedCase.doctor || null,
        diagnosis: selectedCase.disease?.name || selectedCase.caseType || null,
        notes: `صرف علاج من ملف المريض ${patient.fullName}`,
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

      setSelectedMedicines({});
      setActiveComposer(null);
      await Promise.all([
        loadPatient(selectedCase.id),
        loadTreatments(selectedCase.id),
        loadMedicines(),
        loadCaseFinancialDetails(selectedCase.id),
      ]);
      toast.success("تم صرف العلاج", "تم خصم الأدوية من المخزون وربطها بملف المريض وماليته.");
    } catch (submitError) {
      toast.error(
        "تعذر صرف العلاج",
        submitError instanceof Error ? submitError.message : "فشل حفظ الوصفة العلاجية.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddApproval = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCase) {
      return;
    }

    setSaving(true);
    try {
      await postJson(`/api/patient-cases/${selectedCase.id}/approvals`, {
        type: approvalForm.type,
        amount: Number(approvalForm.amount || 0),
        includedServices: approvalForm.includedServices
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        dayLimit: approvalForm.dayLimit ? Number(approvalForm.dayLimit) : null,
        hasLimit: approvalForm.type !== "اعتماد مفتوح",
        notes: approvalForm.notes,
      });

      setApprovalForm(defaultApprovalForm);
      setActiveComposer(null);
      await loadPatient(selectedCase.id);
      await loadCaseFinancialDetails(selectedCase.id);
      toast.success("تمت إضافة الاعتماد", "تم تحديث المالية والسجل الزمني مباشرة.");
    } catch (submitError) {
      toast.error(
        "تعذر إضافة الاعتماد",
        submitError instanceof Error ? submitError.message : "فشل حفظ الاعتماد.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAttachment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCase || !attachmentFile) {
      toast.error("الملف مطلوب", "اختر مرفقًا قبل الرفع.");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("file", attachmentFile);
      formData.set("module", "cases");
      formData.set("entityType", "case");
      formData.set("entityId", String(selectedCase.id));
      formData.set("entityName", `${patient?.fullName || "مريض"} - ملف علاجي ${selectedCase.id}`);
      formData.set("category", attachmentCategory);
      formData.set("notes", attachmentNotes);

      const response = await fetch("/api/attachments/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر رفع المرفق.");
      }

      setAttachmentFile(null);
      setAttachmentNotes("");
      setAttachmentCategory("medical-report");
      setActiveComposer(null);
      await loadAttachments(selectedCase.id);
      await loadPatient(selectedCase.id);
      await loadCaseFinancialDetails(selectedCase.id);
      toast.success("تم رفع المرفق", "أصبح المرفق ظاهرًا داخل ملف المريض.");
    } catch (uploadFailure) {
      toast.error(
        "تعذر رفع المرفق",
        uploadFailure instanceof Error ? uploadFailure.message : "فشل رفع المرفق.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!patient || !photoFile) {
      toast.error("الصورة مطلوبة", "اختر صورة المريض قبل الحفظ.");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("file", photoFile);
      formData.set("module", "patients");
      formData.set("entityType", "patient");
      formData.set("entityId", String(patient.id));
      formData.set("entityName", patient.fullName);
      formData.set("category", "patient_photo");
      formData.set("isPrimary", "true");

      const response = await fetch("/api/attachments/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as { data?: { id: number }; error?: string; message?: string };
      if (!response.ok) {
        throw new Error(payload.error || payload.message || "تعذر رفع الصورة.");
      }

      if (payload.data?.id) {
        await fetch(`/api/attachments/${payload.data.id}`, {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            Accept: "application/json; charset=utf-8",
          },
          body: JSON.stringify({ action: "primary" }),
        });
      }

      setPhotoFile(null);
      setPhotoPreview("");
      setActiveComposer(null);
      await loadPatient(activeCaseId);
      if (activeCaseId) {
        await loadCaseFinancialDetails(activeCaseId);
      }
      toast.success("تم تحديث صورة المريض", "ظهرت الصورة الجديدة في بطاقة المريض وقائمة المرضى.");
    } catch (uploadFailure) {
      toast.error(
        "تعذر تغيير الصورة",
        uploadFailure instanceof Error ? uploadFailure.message : "فشل رفع صورة المريض.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCase || !noteForm.note.trim()) {
      return;
    }

    setSaving(true);
    try {
      await postJson(`/api/patient-cases/${selectedCase.id}/timeline`, {
        note: noteForm.note.trim(),
      });
      setNoteForm(defaultNoteForm);
      setActiveComposer(null);
      await loadPatient(selectedCase.id);
      await loadCaseFinancialDetails(selectedCase.id);
      toast.success("تم تسجيل الملاحظة", "أضيفت الملاحظة إلى السجل الزمني للملف الطبي.");
    } catch (submitError) {
      toast.error(
        "تعذر تسجيل الملاحظة",
        submitError instanceof Error ? submitError.message : "فشل حفظ الملاحظة.",
      );
    } finally {
      setSaving(false);
    }
  };

  const openInvoicePreviewAndQueue = (action: "print" | "pdf") => {
    setInvoicePreviewOpen(true);
    setPendingInvoiceAction(action);
  };

  const getInvoicePrintDocument = () => {
    if (!invoiceRef.current) {
      return "";
    }

    const styleNodes = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((node) => node.outerHTML)
      .join("\n");

    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${invoiceNumber}</title>
    ${styleNodes}
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        direction: rtl;
      }
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .invoice-screen-only,
      .invoice-print-actions {
        display: none !important;
      }
    </style>
  </head>
  <body>
    ${invoiceRef.current.outerHTML}
  </body>
</html>`;
  };

  const runInvoiceOutput = async (action: "print" | "pdf") => {
    if (!invoiceRef.current) {
      toast.error("تعذر تجهيز الفاتورة", "افتح معاينة الفاتورة أولًا ثم أعد المحاولة.");
      return;
    }

    const invoiceHtml = getInvoicePrintDocument();
    if (!invoiceHtml) {
      toast.error("تعذر تجهيز الفاتورة", "لم نتمكن من تجهيز محتوى الفاتورة للطباعة.");
      return;
    }

    if (action === "pdf") {
      toast.info("تصدير PDF", "سيتم فتح نافذة الطباعة لنفس الفاتورة. اختر حفظ كـ PDF من المتصفح.");
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const iframe = document.createElement("iframe");
    iframe.setAttribute("title", "invoice-print-frame");
    iframe.style.position = "fixed";
    iframe.style.left = "0";
    iframe.style.top = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    iframe.style.border = "0";

    const cleanup = () => {
      window.setTimeout(() => {
        iframe.remove();
      }, 1200);
    };

    iframe.onload = () => {
      const printWindow = iframe.contentWindow;
      if (!printWindow) {
        cleanup();
        toast.error("تعذر فتح الطباعة", "المتصفح لم يجهز نافذة الطباعة لهذه الفاتورة.");
        return;
      }

      printWindow.focus();
      window.setTimeout(() => {
        try {
          printWindow.print();
          cleanup();
        } catch {
          cleanup();
          toast.info("الطباعة من المتصفح", "إذا لم تظهر الطباعة تلقائيًا، استخدم معاينة الفاتورة ثم اختر طباعة من قائمة المتصفح.");
        }
      }, 300);
    };

    document.body.appendChild(iframe);
    const frameDocument = iframe.contentDocument;
    if (!frameDocument) {
      cleanup();
      toast.error("تعذر تجهيز الطباعة", "لم نتمكن من إنشاء مستند الطباعة.");
      return;
    }

    frameDocument.open();
    frameDocument.write(invoiceHtml);
    frameDocument.close();
  };

  const handlePrintInvoice = () => {
    if (!selectedCase) {
      toast.info("لا توجد حالة علاجية", "يجب فتح ملف علاجي أولًا لإصدار فاتورة.");
      return;
    }

    if (!invoicePreviewOpen || !invoiceRef.current) {
      openInvoicePreviewAndQueue("print");
      return;
    }

    void runInvoiceOutput("print");
  };

  const handleExportInvoicePdf = () => {
    if (!selectedCase) {
      toast.info("لا توجد حالة علاجية", "يجب فتح ملف علاجي أولًا لإصدار فاتورة.");
      return;
    }

    if (!invoicePreviewOpen || !invoiceRef.current) {
      openInvoicePreviewAndQueue("pdf");
      return;
    }

    void runInvoiceOutput("pdf");
  };

  if (loading) {
    return (
      <ProtectedPage section="patients">
        <LoadingBlock label="جارٍ تحميل الملف الطبي..." />
      </ProtectedPage>
    );
  }

  if (error || !patient) {
    return (
      <ProtectedPage section="patients">
        <div className="page-shell">
          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-center text-rose-200">
            {error || "تعذر العثور على ملف المريض."}
          </div>
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="patients">
      <div className="mx-auto max-w-7xl overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <section className="rounded-[2rem] border border-white/10 bg-[#07111f]/95 p-6 shadow-[0_24px_80px_rgba(2,8,23,0.35)]">
            <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <div className="rounded-[1.75rem] border border-white/10 bg-slate-900/55 p-5">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                  <div className="flex flex-col items-start gap-3">
                    <PatientHeroAvatar name={patient.fullName} photoUrl={patient.photoUrl || null} />
                    {canChangePhoto ? (
                      <button
                        type="button"
                        onClick={() => setActiveComposer("photo")}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-slate-200"
                      >
                        تغيير الصورة
                      </button>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1 space-y-4">
                    <div>
                      <p className="text-sm font-bold tracking-[0.22em] text-cyan-300/80">PATIENT FILE</p>
                      <h1 className="mt-3 text-3xl font-black text-white md:text-4xl">{patient.fullName}</h1>
                      <p className="mt-2 text-sm text-slate-400">
                        ملف طبي موحد يضم الحالة الحالية والخدمات اليومية والاعتمادات والمرفقات والسجل الزمني.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <IdentityCard label="الهاتف" value={patient.phone || "-"} />
                      <IdentityCard label="العمر" value={patient.age ? `${patient.age} سنة` : "-"} />
                      <IdentityCard label="الجنس" value={patient.gender || "-"} />
                      <IdentityCard label="المدينة" value={patient.city || "-"} />
                      <IdentityCard label="المرافق" value={patient.companionName || "-"} />
                      <IdentityCard label="آخر تحديث" value={getLatestUpdate(patient, selectedCase)} />
                      <IdentityCard label="الحالة الحالية" value={selectedCase?.disease?.name || selectedCase?.caseType || "بدون ملف"} />
                      <IdentityCard label="المستشفى" value={selectedCase?.hospital || "-"} />
                      <IdentityCard label="الطبيب" value={selectedCase?.doctor || "-"} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <SummaryCard label="حالة الملف" value={selectedCase?.status || "بدون ملف"} />
                  <SummaryCard label="حالة الاعتماد" value={financialSummary.status} />
                  <SummaryCard label="إجمالي الاعتماد" value={formatCurrency(financialSummary.approved)} />
                  <SummaryCard label="إجمالي المصروف" value={formatCurrency(financialSummary.spent)} />
                  <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                  <SummaryCard label="نسبة الصرف" value={`${getSpendPercentage(financialSummary)}%`} />
                </div>
                {financialSummary.warning ? (
                  <div className="rounded-[1.5rem] border border-amber-400/20 bg-amber-400/10 px-4 py-4 text-sm text-amber-100">
                    {financialSummary.warning}
                  </div>
                ) : null}
                {(patient.cases?.length ?? 0) > 0 ? (
                  <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/60 p-4">
                    <label className="mb-2 block text-sm font-bold text-slate-300">الملف العلاجي الحالي</label>
                    <select
                      value={activeCaseId ?? ""}
                      onChange={(event) => setActiveCaseId(Number(event.target.value))}
                      className={inputClassName}
                    >
                      {(patient.cases ?? []).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.disease?.name || item.caseType} - {item.hospital || "بدون مستشفى"}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {!selectedCase ? (
            <section className="rounded-[2rem] border border-white/10 bg-slate-950/60 p-8">
              <div className="mx-auto max-w-3xl space-y-5 text-center">
                <div className="rounded-[1.75rem] border border-dashed border-cyan-300/20 bg-cyan-300/5 p-6">
                  <h2 className="text-2xl font-black text-white">لا يوجد ملف علاجي لهذا المريض</h2>
                  <p className="mt-3 text-sm leading-7 text-slate-400">
                    افتح ملفًا علاجيًا أولًا حتى تتمكن من إضافة الخدمات والفحوصات والأشعة والأدوية والاعتمادات والمرفقات والملاحظات.
                  </p>
                </div>

                {canCreateCases ? (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveComposer("case")}
                      className="inline-flex items-center justify-center rounded-2xl bg-cyan-300 px-6 py-3 text-sm font-black text-slate-950"
                    >
                      فتح ملف علاجي
                    </button>
                    {canChangePhoto ? (
                      <button
                        type="button"
                        onClick={() => setActiveComposer("photo")}
                        className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-black text-slate-200"
                      >
                        تغيير الصورة
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-300">
                    ليس لديك صلاحية لتنفيذ هذا الإجراء.
                  </div>
                )}
              </div>
            </section>
          ) : (
            <>
              <section className="rounded-[2rem] border border-white/10 bg-[#07111f]/92 p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <h2 className="text-xl font-black text-white">الإجراءات السريعة</h2>
                    <p className="mt-2 text-sm text-slate-400">
                      كل إجراء يعمل من داخل ملف المريض مباشرة بدون صفحات إضافية.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {canAddServices ? (
                      <>
                        <QuickAction onClick={() => openServiceComposer("all")}>إضافة خدمة</QuickAction>
                        <QuickAction onClick={() => openServiceComposer("lab")}>إضافة فحص</QuickAction>
                        <QuickAction onClick={() => openServiceComposer("radiology")}>إضافة أشعة</QuickAction>
                        <QuickAction onClick={() => openServiceComposer("medication")}>إضافة دواء</QuickAction>
                      </>
                    ) : null}
                    {canDispenseMedication && !canAddServices ? (
                      <QuickAction onClick={openMedicationComposer}>إضافة دواء</QuickAction>
                    ) : null}
                    {canManageApprovals ? (
                      <QuickAction onClick={() => setActiveComposer("approval")}>إضافة اعتماد</QuickAction>
                    ) : null}
                    {canUploadAttachments ? (
                      <QuickAction onClick={() => setActiveComposer("attachment")}>رفع مرفق</QuickAction>
                    ) : null}
                    {canAddNotes ? (
                      <QuickAction onClick={() => setActiveComposer("note")}>تسجيل ملاحظة</QuickAction>
                    ) : null}
                    {canChangePhoto ? (
                      <QuickAction onClick={() => setActiveComposer("photo")}>تغيير الصورة</QuickAction>
                    ) : null}
                    <CaseStatusActions caseId={selectedCase.id} currentStatus={selectedCase.status} />
                  </div>
                </div>
              </section>

              <section className="space-y-5">
                <div className="flex flex-wrap gap-3">
                  {patientTabs.map((tab) => (
                    <FilterButton
                      key={tab.id}
                      active={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </FilterButton>
                  ))}
                </div>

                {activeTab === "summary" ? (
                  <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
                    <PanelCard
                      title="ملخص الحالة الطبية"
                      description="بيانات الحالة العلاجية الحالية للمريض."
                    >
                      <div className="grid gap-4 md:grid-cols-2">
                        <SummaryCard label="التشخيص" value={selectedCase.disease?.name || "-"} />
                        <SummaryCard label="نوع الحالة" value={selectedCase.caseType || "-"} />
                        <SummaryCard label="المستشفى" value={selectedCase.hospital || "-"} />
                        <SummaryCard label="الطبيب" value={selectedCase.doctor || "-"} />
                        <SummaryCard label="الداعم" value={selectedCase.sponsor || "-"} />
                        <SummaryCard label="التكلفة التقديرية" value={formatCurrency(selectedCase.estimatedCost)} />
                      </div>
                    </PanelCard>
                    <PanelCard
                      title="الملخص المالي"
                      description="الإجماليات الحالية المرتبطة بهذه الحالة."
                    >
                      <div className="grid gap-4 md:grid-cols-2">
                        <SummaryCard label="إجمالي الاعتماد" value={formatCurrency(financialSummary.approved)} />
                        <SummaryCard label="إجمالي المصروف" value={formatCurrency(financialSummary.spent)} />
                        <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                        <SummaryCard label="الحالة المالية" value={financialSummary.status} />
                      </div>
                    </PanelCard>
                  </div>
                ) : null}

                {activeTab === "report" ? (
                  <div className="space-y-5">
                    <PanelCard
                      title="تقرير الحالة"
                      description="تقرير موحد من نفس بيانات ملف المريض الحالية، يشمل الاعتماد والمصروفات والخدمات والعلاجات والمرفقات والسجل الزمني."
                    >
                      <div className="mb-4 rounded-[1.35rem] border border-white/10 bg-slate-900/70 p-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="text-sm font-bold text-cyan-200">فاتورة الدعم العلاجي</p>
                            <p className="mt-1 text-sm text-slate-400">
                              فاتورة كاملة للحالة العلاجية الحالية تشمل الخدمات والمصروفات والأدوية والاعتمادات.
                            </p>
                          </div>
                        </div>
                      </div>
                      {canViewInvoice ? (
                        <div className="mb-4 flex flex-wrap gap-3">
                          <QuickAction onClick={() => setInvoicePreviewOpen(true)}>معاينة الفاتورة</QuickAction>
                          {canExportInvoice ? (
                            <>
                              <QuickAction onClick={handlePrintInvoice}>طباعة الفاتورة</QuickAction>
                              <QuickAction onClick={handleExportInvoicePdf}>تصدير PDF</QuickAction>
                            </>
                          ) : null}
                        </div>
                      ) : (
                        <div className="mb-4 rounded-[1.2rem] border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-300">
                          ليس لديك صلاحية لعرض أو طباعة فاتورة الدعم العلاجي.
                        </div>
                      )}
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                        <SummaryCard label="المريض" value={patient.fullName} />
                        <SummaryCard label="الحالة" value={selectedCase.disease?.name || selectedCase.caseType || "-"} />
                        <SummaryCard label="إجمالي الاعتماد" value={formatCurrency(financialSummary.approved)} />
                        <SummaryCard label="إجمالي المصروف" value={formatCurrency(financialSummary.spent)} />
                        <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                        <SummaryCard label="حالة الاعتماد" value={financialSummary.status} />
                      </div>
                    </PanelCard>

                    <div className="grid gap-5 xl:grid-cols-2">
                      <PanelCard title="بيانات الملف العلاجي" description="ملخص الحالة الحالية للمريض.">
                        <div className="grid gap-4 md:grid-cols-2">
                          <SummaryCard label="المستشفى" value={selectedCase.hospital || "-"} />
                          <SummaryCard label="الطبيب" value={selectedCase.doctor || "-"} />
                          <SummaryCard label="الداعم" value={selectedCase.sponsor || "-"} />
                          <SummaryCard label="التكلفة التقديرية" value={formatCurrency(selectedCase.estimatedCost)} />
                        </div>
                      </PanelCard>

                      <PanelCard title="توزيع المصروفات" description="توزيع المصروفات حسب التصنيف من نفس ملخص الحالة.">
                        {(caseFinancialDetails?.distribution?.length ?? 0) === 0 ? (
                          <EmptyState title="لا يوجد توزيع بعد" description="سيظهر توزيع المصروفات عند وجود خدمات أو أدوية أو مصروفات." />
                        ) : (
                          <div className="grid gap-3 md:grid-cols-2">
                            {(caseFinancialDetails?.distribution ?? []).map((bucket) => (
                              <div key={bucket.category} className="rounded-[1.2rem] border border-white/10 bg-slate-900/70 p-4">
                                <p className="text-sm text-slate-400">{translateCategory(bucket.category)}</p>
                                <p className="mt-2 text-lg font-black text-white">{formatCurrency(bucket.total)}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </PanelCard>
                    </div>

                    <div className="grid gap-5 xl:grid-cols-2">
                      <PanelCard title="الاعتمادات والمصروفات" description="آخر الاعتمادات والمصروفات المسجلة على الحالة.">
                        <div className="space-y-3">
                          {(caseFinancialDetails?.approvals ?? []).slice(0, 5).map((approval) => (
                            <div key={`approval-${approval.id}`} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                              <p className="font-black text-white">{approval.type}</p>
                              <p className="mt-1 text-sm text-slate-400">{formatCurrency(approval.amount)}</p>
                            </div>
                          ))}
                          {(caseFinancialDetails?.expenses ?? []).slice(0, 5).map((expense) => (
                            <div key={`expense-${expense.id}`} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                              <p className="font-black text-white">{expense.service?.name || expense.description || "مصروف طبي"}</p>
                              <p className="mt-1 text-sm text-slate-400">{formatCurrency(expense.total)}</p>
                            </div>
                          ))}
                        </div>
                      </PanelCard>

                      <PanelCard title="الخدمات والعلاجات" description="الخدمات اليومية والعلاجات المصروفة ضمن نفس التقرير.">
                        <div className="space-y-3">
                          {(selectedCase.services ?? []).slice(0, 5).map((service) => (
                            <div key={`service-${service.id}`} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                              <p className="font-black text-white">{service.customName || service.service.name}</p>
                              <p className="mt-1 text-sm text-slate-400">{formatCurrency(service.total)}</p>
                            </div>
                          ))}
                          {caseTreatments.slice(0, 5).map((treatment) => (
                            <div key={`treatment-${treatment.id}`} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                              <p className="font-black text-white">{treatment.diagnosis || "وصفة علاجية"}</p>
                              <p className="mt-1 text-sm text-slate-400">{formatDate(treatment.createdAt)}</p>
                            </div>
                          ))}
                        </div>
                      </PanelCard>
                    </div>

                    <div className="grid gap-5 xl:grid-cols-2">
                      <PanelCard title="المرفقات" description="آخر المرفقات الخاصة بالحالة الحالية.">
                        {attachments.length === 0 ? (
                          <EmptyState title="لا توجد مرفقات" description="لا توجد مرفقات مرتبطة بهذه الحالة حاليًا." />
                        ) : (
                          <div className="space-y-3">
                            {attachments.slice(0, 5).map((attachment) => (
                              <div key={attachment.id} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                                <p className="font-black text-white">{attachment.fileName || attachment.category || "مرفق"}</p>
                                <p className="mt-1 text-sm text-slate-400">{attachment.notes || "-"}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </PanelCard>

                      <PanelCard title="السجل الزمني" description="آخر الأحداث المسجلة على الملف والحالة.">
                        {(selectedCase.timelines?.length ?? 0) === 0 ? (
                          <EmptyState title="لا يوجد سجل زمني" description="ستظهر الأحداث هنا عند تنفيذ العمليات على الحالة." />
                        ) : (
                          <div className="space-y-3">
                            {(selectedCase.timelines ?? []).slice(0, 6).map((timeline) => (
                              <div key={timeline.id} className="rounded-[1rem] border border-white/10 bg-slate-900/70 p-3">
                                <p className="font-black text-white">{timeline.action}</p>
                                <p className="mt-1 text-sm text-slate-400">{timeline.description || "-"}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </PanelCard>
                    </div>
                  </div>
                ) : null}

                {activeTab === "services" ? (
                  <PanelCard
                    title="الخدمات الطبية اليومية"
                    description="الخدمات تظهر داخل الملف حسب اليوم العلاجي وتاريخ التنفيذ."
                  >
                    {canAddServices ? (
                      <div className="flex flex-wrap gap-3">
                        <QuickAction onClick={() => openServiceComposer("all")}>إضافة خدمات جديدة</QuickAction>
                      </div>
                    ) : null}
                    {servicesByDay.length === 0 ? (
                      <EmptyState
                        title="لا توجد خدمات يومية"
                        description="استخدم الإجراء السريع لإضافة خدمة أو فحص أو أشعة أو دواء."
                      />
                    ) : (
                      <div className="space-y-4">
                        {servicesByDay.map((group) => (
                          <ServiceDayCard
                            key={group.date}
                            dayLabel={group.label}
                            dayDate={group.date}
                            services={group.services}
                            totalCost={group.totalCost}
                            canAddServices={canAddServices}
                            onAddForDay={() => {
                              setServiceDate(group.date);
                              openServiceComposer("all");
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </PanelCard>
                ) : null}

                {activeTab === "finance" ? (
                  <div className="space-y-5">
                    <PanelCard
                      title="الملخص المالي"
                      description="ملخص الاعتماد والمصروفات للحالة العلاجية الحالية مع حالة السقف المالي."
                    >
                      {canViewInvoice ? (
                        <div className="mb-4 rounded-[1.35rem] border border-white/10 bg-slate-900/70 p-4">
                          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div>
                              <p className="text-sm font-bold text-cyan-200">فاتورة الدعم العلاجي</p>
                              <p className="mt-1 text-sm text-slate-400">
                                يمكن فتح نفس فاتورة الحالة الحالية من تبويب المالية للطباعة أو التصدير.
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              <QuickAction onClick={() => setInvoicePreviewOpen(true)}>معاينة الفاتورة</QuickAction>
                              {canExportInvoice ? (
                                <>
                                  <QuickAction onClick={handlePrintInvoice}>طباعة الفاتورة</QuickAction>
                                  <QuickAction onClick={handleExportInvoicePdf}>تصدير PDF</QuickAction>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ) : null}
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                        <SummaryCard label="إجمالي الاعتمادات" value={formatCurrency(financialSummary.approved)} />
                        <SummaryCard label="إجمالي المصروفات" value={formatCurrency(financialSummary.spent)} />
                        <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                        <SummaryCard label="الفائض" value={formatCurrency(financialSummary.overrun || 0)} />
                        <SummaryCard label="نسبة الصرف" value={`${getSpendPercentage(financialSummary)}%`} />
                        <SummaryCard label="حالة الاعتماد" value={financialSummary.status} />
                      </div>
                      {financialSummary.warning ? (
                        <div className="mt-4 rounded-[1.3rem] border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                          {financialSummary.warning}
                        </div>
                      ) : null}
                    </PanelCard>

                    <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
                      <PanelCard title="الاعتمادات" description="كل الاعتمادات المضافة على هذه الحالة مع نوعها وحالتها.">
                        {(caseFinancialDetails?.approvals?.length ?? selectedCase.approvals?.length ?? 0) === 0 ? (
                          <EmptyState title="لا توجد اعتمادات" description="أضف أول اعتماد من داخل الملف." />
                        ) : (
                          <div className="space-y-3">
                            {(caseFinancialDetails?.approvals ?? selectedCase.approvals ?? []).map((approval) => (
                              <div key={approval.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                                <div className="grid gap-3 lg:grid-cols-[1.15fr_0.85fr]">
                                  <div>
                                    <p className="font-black text-white">{approval.type}</p>
                                    <p className="mt-1 text-sm text-slate-400">
                                      الرقم: {approval.approvalNumber || `APP-${approval.id}`}
                                    </p>
                                    <p className="mt-2 text-sm text-slate-300">
                                      {approval.includedServices || approval.notes || "يشمل خدمات الحالة حسب الاعتماد."}
                                    </p>
                                  </div>
                                  <div className="grid gap-2 sm:grid-cols-2">
                                    <SummaryCard label="المبلغ" value={formatCurrency(approval.amount)} />
                                    <SummaryCard label="الحالة" value={approval.status || "-"} />
                                    <SummaryCard
                                      label="الأيام"
                                      value={approval.dayLimit ? `${approval.dayLimit} يوم` : "-"}
                                    />
                                    <SummaryCard
                                      label="من أضاف"
                                      value={approval.approvedBy?.name || "النظام"}
                                    />
                                  </div>
                                </div>
                                <p className="mt-3 text-xs text-slate-400">{formatDate(approval.createdAt)}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </PanelCard>

                      <PanelCard title="توزيع المصروفات" description="توزيع واضح لبنود المصروفات حسب التصنيف المالي.">
                        {(caseFinancialDetails?.distribution?.length ?? 0) === 0 ? (
                          <EmptyState title="لا يوجد توزيع بعد" description="سيظهر توزيع المصروفات بعد إضافة خدمات أو أدوية أو مصروفات." />
                        ) : (
                          <div className="grid gap-3 md:grid-cols-2">
                            {(caseFinancialDetails?.distribution ?? []).map((bucket) => (
                              <div key={bucket.category} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                                <p className="text-sm text-slate-400">{translateCategory(bucket.category)}</p>
                                <p className="mt-2 text-xl font-black text-white">{formatCurrency(bucket.total)}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </PanelCard>
                    </div>

                    <PanelCard title="المصروفات" description="كل مصروف ظاهر مع مصدره والحساب المحاسبي ومركز التكلفة المرتبط به.">
                      {(caseFinancialDetails?.expenses?.length ?? selectedCase.expenses?.length ?? 0) === 0 ? (
                        <EmptyState title="لا توجد مصروفات" description="ستظهر هنا تلقائيًا عند إضافة الخدمات أو صرف الأدوية." />
                      ) : (
                        <div className="space-y-3">
                          {(caseFinancialDetails?.expenses ?? selectedCase.expenses ?? []).map((expense) => (
                            <div key={expense.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="grid gap-3 xl:grid-cols-[1.1fr_0.9fr_0.9fr]">
                                <div>
                                  <p className="font-black text-white">
                                    {expense.service?.name || expense.description || "مصروف طبي"}
                                  </p>
                                  <p className="mt-1 text-sm text-slate-400">
                                    {expense.sourceLabel || mapExpenseSourceLabel(expense.source, expense.category)}
                                    {" · "}
                                    {translateCategory(expense.category)}
                                  </p>
                                  <p className="mt-2 text-sm text-slate-300">
                                    {expense.notes || expense.description || "بدون ملاحظات إضافية"}
                                  </p>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <SummaryCard label="الكمية" value={String(expense.quantity || 1)} />
                                  <SummaryCard label="السعر" value={formatCurrency(Number(expense.amount || 0))} />
                                  <SummaryCard label="الإجمالي" value={formatCurrency(expense.total)} />
                                  <SummaryCard label="التاريخ" value={formatDate(expense.createdAt)} />
                                </div>
                                <div className="grid gap-2">
                                  <SummaryCard
                                    label="الحساب المحاسبي"
                                    value={
                                      expense.account?.name
                                        ? `${expense.account.name}${expense.account.code ? ` - ${expense.account.code}` : ""}`
                                        : "غير مرتبط"
                                    }
                                  />
                                  <SummaryCard
                                    label="مركز التكلفة"
                                    value={
                                      expense.costCenter?.name
                                        ? `${expense.costCenter.name}${expense.costCenter.code ? ` - ${expense.costCenter.code}` : ""}`
                                        : "غير مرتبط"
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </PanelCard>
                  </div>
                ) : null}

                {activeTab === "treatments" ? (
                  <div className="space-y-5">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <CategoryBucket title="الفحوصات" items={filterServicesByCategory(selectedCase.services ?? [], "lab")} />
                      <CategoryBucket title="الأشعة" items={filterServicesByCategory(selectedCase.services ?? [], "radiology")} />
                      <CategoryBucket title="الأدوية" items={filterServicesByCategory(selectedCase.services ?? [], "medication")} />
                      <CategoryBucket title="العمليات والخدمات الطبية" items={filterServicesByCategory(selectedCase.services ?? [], "medical", "surgery")} />
                    </div>

                    <PanelCard title="الوصفات والعلاجات" description="الوصفات الصادرة من الصيدلية تظهر هنا للقراءة داخل ملف المريض.">
                      {caseTreatments.length === 0 ? (
                        <EmptyState title="لا توجد وصفات" description="ستظهر هنا الأدوية والعلاجات المرتبطة بهذه الحالة." />
                      ) : (
                        <div className="space-y-3">
                          {caseTreatments.map((treatment) => (
                            <div key={treatment.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-black text-white">{treatment.diagnosis || "وصفة علاجية"}</p>
                                  <p className="mt-1 text-sm text-slate-400">{treatment.notes || "بدون ملاحظات"}</p>
                                  <p className="mt-2 text-xs text-slate-500">
                                    {treatment.createdBy?.name || "الصيدلي"}
                                  </p>
                                </div>
                                <div className="text-left text-xs text-slate-400">{formatDate(treatment.createdAt)}</div>
                              </div>
                              <div className="mt-4 space-y-3">
                                {(treatment.items ?? []).map((item) => (
                                  <div key={item.id} className="rounded-[1rem] border border-white/10 bg-[#09121f] p-3">
                                    {item.medicationName || item.medicine || "دواء"} x {item.quantity || 1}
                                    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                      <SummaryCard label="الجرعة" value={item.dosage || "-"} />
                                      <SummaryCard label="مدة الاستخدام" value={item.duration || "-"} />
                                      <SummaryCard label="التعليمات" value={item.instructions || "-"} />
                                      <SummaryCard label="السعر" value={formatCurrency(Number(item.unitPrice || 0))} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </PanelCard>
                  </div>
                ) : null}

                {activeTab === "attachments" ? (
                  <PanelCard title="مرفقات الملف الطبي" description="كل المرفقات الخاصة بالحالة الحالية تظهر داخل الملف نفسه.">
                    {attachments.length === 0 ? (
                      <EmptyState title="لا توجد مرفقات" description="استخدم الإجراء السريع لرفع أول مستند للحالة الحالية." />
                    ) : (
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {attachments.map((attachment) => (
                          <article key={attachment.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                            <p className="font-black text-white">{attachment.title || attachment.fileName}</p>
                            <p className="mt-2 text-sm text-slate-400">{attachment.fileName}</p>
                            <a
                              href={attachment.contentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-4 inline-flex rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-slate-100"
                            >
                              فتح المرفق
                            </a>
                          </article>
                        ))}
                      </div>
                    )}
                  </PanelCard>
                ) : null}

                {activeTab === "timeline" ? (
                  <PanelCard title="السجل الزمني" description="سجل موحد للحالة يشمل الإنشاء والاعتمادات والخدمات والمرفقات والملاحظات.">
                    {(selectedCase.timelines?.length ?? 0) === 0 ? (
                      <EmptyState title="لا توجد أحداث" description="سيظهر هنا كل ما يحدث داخل الملف الطبي بالتسلسل الزمني." />
                    ) : (
                      <div className="space-y-3">
                        {selectedCase.timelines?.map((timeline) => (
                          <div key={timeline.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-200">
                                  {timelineIcon(timeline.action)}
                                </span>
                                <div>
                                  <p className="font-black text-white">{timeline.action}</p>
                                  <p className="mt-1 text-sm text-slate-400">{timeline.description || "-"}</p>
                                </div>
                              </div>
                              <div className="text-left text-xs text-slate-400">
                                <p>{timeline.createdBy?.name || "النظام"}</p>
                                <p className="mt-1">{formatDate(timeline.createdAt)}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </PanelCard>
                ) : null}
              </section>
            </>
          )}

          <div className="flex justify-end">
            <Link
              href="/patients"
              className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
            >
              العودة إلى قائمة المرضى
            </Link>
          </div>
        </div>
      </div>

      {activeComposer === "case" ? (
        <OverlayPanel
          title="فتح ملف علاجي"
          description="أنشئ حالة علاجية جديدة لهذا المريض من داخل نفس الصفحة."
          onClose={() => setActiveComposer(null)}
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <SmartSelectWithCreate
              label="التشخيص / المرض"
              value={caseForm.diseaseId}
              options={references.disease}
              loading={referencesLoading}
              error={referencesError}
              canCreate={canManageReferences}
              createLabel="إضافة تشخيص جديد"
              createFields={[
                { id: "name", label: "اسم المرض", required: true },
                { id: "category", label: "التصنيف" },
                { id: "defaultCost", label: "التكلفة الافتراضية", type: "number" },
                { id: "notes", label: "ملاحظات", type: "textarea" },
              ]}
              onSelect={(nextValue, option) =>
                setCaseForm((current) => ({
                  ...current,
                  diseaseId: nextValue,
                  disease: option?.label || "",
                  estimatedCost: current.estimatedCost || String(option?.metadata?.defaultCost ?? ""),
                }))
              }
              onCreate={async (values) =>
                createReference("disease", values.name, {
                  category: values.category,
                  defaultCost: values.defaultCost,
                  notes: values.notes,
                })
              }
            />

            <SmartSelectWithCreate
              label="المستشفى"
              value={caseForm.hospital}
              options={references.hospital}
              loading={referencesLoading}
              error={referencesError}
              canCreate={canManageReferences}
              createLabel="إضافة مستشفى جديد"
              createFields={[
                { id: "name", label: "اسم المستشفى", required: true },
                { id: "city", label: "المدينة" },
                { id: "hospitalType", label: "نوع المستشفى" },
                { id: "discountRate", label: "نسبة الخصم", type: "number" },
                { id: "notes", label: "ملاحظات", type: "textarea" },
              ]}
              onSelect={(nextValue, option) =>
                setCaseForm((current) => ({
                  ...current,
                  hospital: option?.label || nextValue,
                }))
              }
              onCreate={async (values) =>
                createReference("hospital", values.name, {
                  city: values.city,
                  hospitalType: values.hospitalType,
                  discountRate: values.discountRate,
                  notes: values.notes,
                })
              }
            />

            <SmartSelectWithCreate
              label="الطبيب"
              value={caseForm.doctor}
              options={references.doctor}
              loading={referencesLoading}
              error={referencesError}
              canCreate={canManageReferences}
              createLabel="إضافة طبيب جديد"
              createFields={[
                { id: "name", label: "اسم الطبيب", required: true },
                { id: "specialty", label: "التخصص" },
                { id: "phone", label: "الهاتف" },
                { id: "hospital", label: "المستشفى المرتبط" },
              ]}
              onSelect={(nextValue, option) =>
                setCaseForm((current) => ({
                  ...current,
                  doctor: option?.label || nextValue,
                }))
              }
              onCreate={async (values) =>
                createReference("doctor", values.name, {
                  specialty: values.specialty,
                  phone: values.phone,
                  hospital: values.hospital,
                })
              }
            />

            <SmartSelectWithCreate
              label="نوع الحالة"
              value={caseForm.caseType}
              options={references.caseType}
              loading={referencesLoading}
              error={referencesError}
              canCreate={canManageReferences}
              createLabel="إضافة نوع حالة"
              createFields={[{ id: "name", label: "اسم نوع الحالة", required: true }]}
              onSelect={(nextValue, option) =>
                setCaseForm((current) => ({
                  ...current,
                  caseType: option?.label || nextValue,
                }))
              }
              onCreate={async (values) => createReference("caseType", values.name, {})}
            />

            <Field label="التكلفة التقديرية">
              <input
                type="number"
                value={caseForm.estimatedCost}
                onChange={(event) => updateState(setCaseForm, "estimatedCost", event.target.value)}
                className={inputClassName}
              />
            </Field>

            <SmartSelectWithCreate
              label="الداعم / الممول"
              value={caseForm.sponsor}
              options={references.sponsor}
              loading={referencesLoading}
              error={referencesError}
              canCreate={canManageReferences}
              createLabel="إضافة داعم جديد"
              createFields={[
                { id: "name", label: "اسم الداعم", required: true },
                { id: "phone", label: "الهاتف" },
                { id: "supportType", label: "نوع الدعم" },
                { id: "notes", label: "ملاحظات", type: "textarea" },
              ]}
              onSelect={(nextValue, option) =>
                setCaseForm((current) => ({
                  ...current,
                  sponsor: option?.label || nextValue,
                }))
              }
              onCreate={async (values) =>
                createReference("sponsor", values.name, {
                  phone: values.phone,
                  supportType: values.supportType,
                  notes: values.notes,
                })
              }
            />
          </div>

          <Field label="ملاحظات الحالة">
            <textarea
              rows={4}
              value={caseForm.notes}
              onChange={(event) => updateState(setCaseForm, "notes", event.target.value)}
              className={inputClassName}
            />
          </Field>

          <PanelActions
            onClose={() => setActiveComposer(null)}
            onSubmit={() => void handleCreateCase()}
            disabled={saving}
            submitLabel={saving ? "جارٍ الحفظ..." : "حفظ الملف العلاجي"}
          />
        </OverlayPanel>
      ) : null}

      {activeComposer === "service" && selectedCase ? (
        <OverlayPanel
          title="إضافة خدمات طبية"
          description="اختر عدة خدمات دفعة واحدة من القائمة الحقيقية، وسيتم ربطها تلقائيًا بالمصروفات والملخص المالي."
          onClose={() => setActiveComposer(null)}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="تاريخ الخدمة">
              <input
                type="date"
                value={serviceDate}
                onChange={(event) => setServiceDate(event.target.value)}
                className={inputClassName}
              />
            </Field>
            <Field label="نوع العرض">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <FilterButton active={serviceFilter === "all"} onClick={() => setServiceFilter("all")}>
                  كل الخدمات
                </FilterButton>
                <FilterButton active={serviceFilter === "lab"} onClick={() => setServiceFilter("lab")}>
                  Lab
                </FilterButton>
                <FilterButton active={serviceFilter === "radiology"} onClick={() => setServiceFilter("radiology")}>
                  Radiology
                </FilterButton>
                <FilterButton active={serviceFilter === "medication"} onClick={() => setServiceFilter("medication")}>
                  Medication
                </FilterButton>
              </div>
            </Field>
          </div>

          <SmartSelectWithCreate
            label="اختيار خدمة وإضافتها إلى القائمة"
            value=""
            options={filteredServiceOptions}
            loading={referencesLoading}
            error={referencesError}
            canCreate={canCreateServiceDefinitions}
            createLabel="إضافة خدمة طبية جديدة"
            createFields={[
              { id: "name", label: "اسم الخدمة", required: true },
              {
                id: "category",
                label: "التصنيف",
                type: "select",
                options: [
                  { label: "Lab", value: "Lab" },
                  { label: "Radiology", value: "Radiology" },
                  { label: "Medication", value: "Medication" },
                  { label: "Medical", value: "Medical" },
                  { label: "Surgery", value: "Surgery" },
                  { label: "Emergency", value: "Emergency" },
                  { label: "Administrative", value: "Administrative" },
                  { label: "Companion", value: "Companion" },
                  { label: "Financial", value: "Financial" },
                ],
              },
              { id: "defaultPrice", label: "السعر الافتراضي", type: "number" },
              { id: "providerType", label: "مقدم الخدمة" },
              { id: "notes", label: "ملاحظات", type: "textarea" },
            ]}
            onSelect={(nextValue, option) => {
              if (!nextValue || !option) {
                return;
              }
              addServiceDraft(option);
            }}
            onCreate={async (values) =>
              createReference("service", values.name, {
                category: values.category,
                defaultPrice: values.defaultPrice,
                providerType: values.providerType,
                notes: values.notes,
              })
            }
          />

          {Object.keys(selectedServices).length === 0 ? (
            <EmptyState title="لا توجد خدمات مختارة" description="اختر خدمة واحدة أو أكثر لتكوين خدمات اليوم." />
          ) : (
            <div className="space-y-3">
              {Object.values(selectedServices).map((row) => {
                const option = references.service.find((item) => Number(item.value) === row.serviceId);
                return (
                  <div key={row.serviceId} className="rounded-[1.4rem] border border-white/10 bg-slate-900/70 p-4">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-black text-white">{option?.label || `خدمة #${row.serviceId}`}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {String(option?.metadata?.category ?? "Medical")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSelectedService(row.serviceId)}
                        className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200"
                      >
                        إزالة
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-4">
                      <Field label="الكمية">
                        <input
                          type="number"
                          value={row.quantity}
                          onChange={(event) =>
                            updateSelectedService(row.serviceId, "quantity", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="السعر">
                        <input
                          type="number"
                          value={row.unitPrice}
                          disabled={!canEditPrice}
                          onChange={(event) =>
                            updateSelectedService(row.serviceId, "unitPrice", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="الخصم">
                        <input
                          type="number"
                          value={row.discount}
                          onChange={(event) =>
                            updateSelectedService(row.serviceId, "discount", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <SummaryCard
                        label="الإجمالي"
                        value={formatCurrency(
                          Number(row.quantity || 0) * Number(row.unitPrice || 0) - Number(row.discount || 0),
                        )}
                      />
                    </div>

                    <Field label="ملاحظات">
                      <textarea
                        rows={3}
                        value={row.notes}
                        onChange={(event) =>
                          updateSelectedService(row.serviceId, "notes", event.target.value)
                        }
                        className={inputClassName}
                      />
                    </Field>
                  </div>
                );
              })}
            </div>
          )}

          <PanelActions
            onClose={() => setActiveComposer(null)}
            onSubmit={() => void handleAddServices()}
            disabled={saving}
            submitLabel={saving ? "جارٍ الحفظ..." : "حفظ خدمات اليوم"}
          />
        </OverlayPanel>
      ) : null}

      {activeComposer === "medication" && selectedCase ? (
        <OverlayPanel
          title="صرف علاج للمريض"
          description="اختر أكثر من دواء من المخزون الحقيقي، وسيتم خصم الكميات وإنشاء الوصفة والمصروفات الطبية تلقائيًا."
          onClose={() => setActiveComposer(null)}
        >
          <SmartSelectWithCreate
            label="اختيار دواء وإضافته إلى الوصفة"
            value=""
            options={medicineOptions}
            loading={medicinesLoading}
            error={medicinesError}
            canCreate={canCreateMedicines}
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
            onSelect={(nextValue, option) => {
              if (!nextValue || !option) {
                return;
              }
              addMedicineDraft(option);
            }}
            onCreate={async (values) => {
              const payload = await postJson<{ data?: MedicineCatalogItem }>("/api/pharmacy/medicines", {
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
              setMedicines((current) =>
                [...current, medicine].sort((a, b) => a.name.localeCompare(b.name, "ar")),
              );
              return {
                value: String(medicine.id),
                label: medicine.name,
                description: `${medicine.unit || "وحدة"} - متوفر ${medicine.stockQuantity}`,
                metadata: {
                  defaultPrice: medicine.defaultPrice,
                  stockQuantity: medicine.stockQuantity,
                  unit: medicine.unit,
                  supplier: medicine.supplier,
                  category: medicine.category,
                },
              };
            }}
          />

          {Object.keys(selectedMedicines).length === 0 ? (
            <EmptyState
              title="لا توجد أدوية مختارة"
              description="اختر دواء واحدًا أو أكثر لتكوين وصفة علاجية مرتبطة بملف المريض."
            />
          ) : (
            <div className="space-y-3">
              {Object.values(selectedMedicines).map((row) => {
                const medicine = medicines.find((item) => item.id === row.medicineId);
                const total = Number(row.quantity || 0) * Number(row.unitPrice || 0);
                return (
                  <div key={row.medicineId} className="rounded-[1.4rem] border border-white/10 bg-slate-900/70 p-4">
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-black text-white">{medicine?.name || `دواء #${row.medicineId}`}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {medicine?.unit || "وحدة"} - متوفر {medicine?.stockQuantity ?? 0}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSelectedMedicine(row.medicineId)}
                        className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200"
                      >
                        إزالة
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
                      <Field label="الكمية">
                        <input
                          type="number"
                          value={row.quantity}
                          onChange={(event) =>
                            updateSelectedMedicine(row.medicineId, "quantity", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="الجرعة">
                        <input
                          value={row.dosage}
                          onChange={(event) =>
                            updateSelectedMedicine(row.medicineId, "dosage", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="مدة الاستخدام">
                        <input
                          value={row.duration}
                          onChange={(event) =>
                            updateSelectedMedicine(row.medicineId, "duration", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="التعليمات">
                        <input
                          value={row.instructions}
                          onChange={(event) =>
                            updateSelectedMedicine(row.medicineId, "instructions", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <Field label="السعر">
                        <input
                          type="number"
                          value={row.unitPrice}
                          onChange={(event) =>
                            updateSelectedMedicine(row.medicineId, "unitPrice", event.target.value)
                          }
                          className={inputClassName}
                        />
                      </Field>
                      <SummaryCard label="الإجمالي" value={formatCurrency(total)} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <PanelActions
            onClose={() => setActiveComposer(null)}
            onSubmit={() => void handleDispenseMedication()}
            disabled={saving}
            submitLabel={saving ? "جارٍ الحفظ..." : "حفظ الوصفة العلاجية"}
          />
        </OverlayPanel>
      ) : null}

      {activeComposer === "approval" && selectedCase ? (
        <OverlayPanel
          title="إضافة اعتماد مالي"
          description="الاعتماد سيرتبط بالحالة الحالية مباشرة."
          onClose={() => setActiveComposer(null)}
        >
          <form onSubmit={handleAddApproval} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="نوع الاعتماد">
                <select
                  value={approvalForm.type}
                  onChange={(event) => updateState(setApprovalForm, "type", event.target.value)}
                  className={inputClassName}
                >
                  {approvalTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="المبلغ">
                <input
                  type="number"
                  value={approvalForm.amount}
                  onChange={(event) => updateState(setApprovalForm, "amount", event.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="عدد الأيام إن وجد">
                <input
                  type="number"
                  value={approvalForm.dayLimit}
                  onChange={(event) => updateState(setApprovalForm, "dayLimit", event.target.value)}
                  className={inputClassName}
                />
              </Field>
            </div>

            <Field label="البنود المشمولة">
              <input
                value={approvalForm.includedServices}
                onChange={(event) =>
                  updateState(setApprovalForm, "includedServices", event.target.value)
                }
                placeholder="مثال: فحوصات، أشعة، أدوية"
                className={inputClassName}
              />
            </Field>

            <Field label="ملاحظات">
              <textarea
                rows={4}
                value={approvalForm.notes}
                onChange={(event) => updateState(setApprovalForm, "notes", event.target.value)}
                className={inputClassName}
              />
            </Field>

            <PanelActions
              onClose={() => setActiveComposer(null)}
              disabled={saving}
              submitLabel={saving ? "جارٍ الحفظ..." : "حفظ الاعتماد"}
            />
          </form>
        </OverlayPanel>
      ) : null}

      {activeComposer === "attachment" && selectedCase ? (
        <OverlayPanel
          title="رفع مرفق"
          description="ارفع ملفًا واحدًا وسيظهر مباشرة في تبويب المرفقات."
          onClose={() => setActiveComposer(null)}
        >
          <form onSubmit={handleUploadAttachment} className="space-y-4">
            <Field label="تصنيف المرفق">
              <select
                value={attachmentCategory}
                onChange={(event) => setAttachmentCategory(event.target.value)}
                className={inputClassName}
              >
                <option value="medical-report">تقرير طبي</option>
                <option value="lab-report">نتيجة فحص</option>
                <option value="radiology-report">تقرير أشعة</option>
                <option value="invoice">فاتورة</option>
                <option value="other">أخرى</option>
              </select>
            </Field>

            <Field label="المرفق">
              <input type="file" onChange={handleAttachmentChange(setAttachmentFile)} className={inputClassName} />
            </Field>

            <Field label="ملاحظات">
              <textarea
                rows={4}
                value={attachmentNotes}
                onChange={(event) => setAttachmentNotes(event.target.value)}
                className={inputClassName}
              />
            </Field>

            <PanelActions
              onClose={() => setActiveComposer(null)}
              disabled={saving}
              submitLabel={saving ? "جارٍ الرفع..." : "رفع المرفق"}
            />
          </form>
        </OverlayPanel>
      ) : null}

      {activeComposer === "note" && selectedCase ? (
        <OverlayPanel
          title="تسجيل ملاحظة"
          description="الملاحظة ستظهر مباشرة في السجل الزمني للحالة الحالية."
          onClose={() => setActiveComposer(null)}
        >
          <form onSubmit={handleAddNote} className="space-y-4">
            <Field label="نص الملاحظة">
              <textarea
                rows={5}
                value={noteForm.note}
                onChange={(event) => updateState(setNoteForm, "note", event.target.value)}
                className={inputClassName}
              />
            </Field>

            <PanelActions
              onClose={() => setActiveComposer(null)}
              disabled={saving}
              submitLabel={saving ? "جارٍ الحفظ..." : "حفظ الملاحظة"}
            />
          </form>
        </OverlayPanel>
      ) : null}
      {invoicePreviewOpen && patient && selectedCase ? (
        <OverlayPanel
          title="معاينة فاتورة دعم علاجي"
          description="فاتورة قابلة للطباعة بتنسيق A4 وتقرأ من نفس بيانات ملف المريض الحالية."
          onClose={() => setInvoicePreviewOpen(false)}
        >
          <TreatmentInvoice
            ref={invoiceRef}
            data-invoice-root="patient-treatment-invoice"
            patient={{
              id: patient.id,
              fullName: patient.fullName,
              phone: patient.phone,
              age: patient.age,
              city: patient.city,
            }}
            patientCase={{
              id: selectedCase.id,
              caseType: selectedCase.caseType,
              hospital: selectedCase.hospital,
              doctor: selectedCase.doctor,
              status: selectedCase.status,
              createdAt: selectedCase.createdAt,
              disease: selectedCase.disease,
            }}
            approvals={caseFinancialDetails?.approvals ?? selectedCase.approvals ?? []}
            expenses={caseFinancialDetails?.expenses ?? selectedCase.expenses ?? []}
            services={selectedCase.services ?? []}
            treatments={caseTreatments}
            distribution={caseFinancialDetails?.distribution ?? []}
            summary={financialSummary}
            invoiceNumber={invoiceNumber}
            invoiceDate={invoiceDate}
            organizationName={printSettings.organizationName || undefined}
            logoUrl={printSettings.logoUrl || undefined}
            stampUrl={printSettings.stampUrl || undefined}
            signatureUrl={printSettings.signatureUrl || undefined}
            contactPhone={printSettings.contactPhone || undefined}
            actionSlot={
              <>
                {canExportInvoice ? (
                  <>
                    <button
                      type="button"
                      onClick={handlePrintInvoice}
                      className="rounded-2xl bg-[#d4af37] px-5 py-3 text-sm font-black text-[#0c2444]"
                    >
                      طباعة الفاتورة
                    </button>
                    <button
                      type="button"
                      onClick={handleExportInvoicePdf}
                      className="rounded-2xl border border-[#d4af37]/45 bg-white px-5 py-3 text-sm font-black text-[#0c2444]"
                    >
                      تصدير PDF
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => setInvoicePreviewOpen(false)}
                  className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200"
                >
                  إغلاق المعاينة
                </button>
              </>
            }
          />
        </OverlayPanel>
      ) : null}
      {activeComposer === "photo" && patient ? (
        <OverlayPanel
          title="تغيير صورة المريض"
          description="ارفع صورة واضحة للمريض، وستظهر مباشرة في بطاقة الملف وقائمة المرضى."
          onClose={() => setActiveComposer(null)}
        >
          <form onSubmit={handleUploadPhoto} className="space-y-5">
            <div className="flex flex-col items-center gap-4 rounded-[1.5rem] border border-white/10 bg-slate-900/60 p-5 text-center">
              <PatientHeroAvatar
                name={patient.fullName}
                photoUrl={photoPreview || patient.photoUrl || null}
                size="lg"
              />
              <div className="space-y-1">
                <p className="text-base font-black text-white">{patient.fullName}</p>
                <p className="text-sm text-slate-400">حدّث الصورة لتصعيد جودة عرض ملف المريض.</p>
              </div>
            </div>

            <Field label="اختيار صورة">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoSelection(setPhotoFile, setPhotoPreview)}
                className={inputClassName}
              />
            </Field>

            <PanelActions
              onClose={() => setActiveComposer(null)}
              disabled={saving || !photoFile}
              submitLabel={saving ? "جارٍ الرفع..." : "حفظ الصورة"}
            />
          </form>
        </OverlayPanel>
      ) : null}
    </ProtectedPage>
  );
}

function OverlayPanel({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#07111f] p-5 shadow-[0_32px_90px_rgba(2,8,23,0.45)]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-white">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-400">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-200"
          >
            إغلاق
          </button>
        </div>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-300">{label}</span>
      {children}
    </label>
  );
}

function IdentityCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.35rem] border border-white/10 bg-slate-900/65 p-4">
      <p className="text-xs font-bold tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-black text-white">{value}</p>
    </div>
  );
}

function PatientHeroAvatar({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl?: string | null;
  size?: "md" | "lg";
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "م";
  const dimensions =
    size === "lg" ? "h-28 w-28 rounded-[2rem] text-4xl" : "h-24 w-24 rounded-[1.75rem] text-3xl";

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${dimensions} object-cover ring-1 ring-white/10`}
      />
    );
  }

  return (
    <div
      className={`grid ${dimensions} place-items-center bg-[linear-gradient(135deg,#67e8f9,#0f172a)] font-black text-slate-950 shadow-[0_18px_40px_rgba(103,232,249,0.18)]`}
    >
      {initial}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.35rem] border border-white/10 bg-slate-900/65 p-4">
      <p className="text-sm text-slate-400">{label}</p>
      <h3 className="mt-2 text-base font-black text-white">{value}</h3>
    </div>
  );
}

function QuickAction({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: (e?: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className="pointer-events-auto relative z-10 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-100 transition hover:bg-cyan-300/10 hover:text-cyan-100"
    >
      {children}
    </button>
  );
}

function PanelCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-white/10 bg-[#07111f]/92 p-5">
      <div className="mb-5">
        <h3 className="text-xl font-black text-white">{title}</h3>
        <p className="mt-2 text-sm leading-7 text-slate-400">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: (e?: React.MouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`pointer-events-auto relative z-10 rounded-2xl px-4 py-3 text-right text-sm font-bold transition ${
        active ? "bg-cyan-300/10 text-cyan-200" : "border border-white/10 bg-white/5 text-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

function PanelActions({
  onClose,
  onSubmit,
  disabled,
  submitLabel,
}: {
  onClose: () => void;
  onSubmit?: () => void;
  disabled?: boolean;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200"
      >
        إغلاق
      </button>
      <button
        type={onSubmit ? "button" : "submit"}
        onClick={onSubmit}
        disabled={disabled}
        className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </div>
  );
}

function ServiceDayCard({
  dayLabel,
  dayDate,
  services,
  totalCost,
  canAddServices,
  onAddForDay,
}: {
  dayLabel: string;
  dayDate: string;
  services: PatientService[];
  totalCost: number;
  canAddServices?: boolean;
  onAddForDay?: () => void;
}) {
  return (
    <div className="rounded-[1.6rem] border border-white/10 bg-slate-900/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-lg font-black text-white">{dayLabel}</h4>
          <p className="mt-1 text-sm text-slate-400">{dayDate.replaceAll("-", "/")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-bold text-cyan-200">
            {services.length} خدمة
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-slate-200">
            {formatCurrency(totalCost)}
          </span>
          {canAddServices && onAddForDay ? (
            <button
              type="button"
              onClick={onAddForDay}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-slate-100"
            >
              إضافة خدمة لهذا اليوم
            </button>
          ) : null}
        </div>
      </div>
      <div className="space-y-3">
        {services.map((service) => (
          <div key={service.id} className="rounded-[1.25rem] border border-white/10 bg-[#09121f] px-4 py-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-black text-white">{service.customName || service.service.name}</p>
                <p className="mt-1 text-sm text-slate-400">{translateCategory(service.service.category)}</p>
              </div>
              <div className="text-sm font-bold text-slate-200">
                {service.quantity} × {formatCurrency(service.unitPrice)} - خصم {formatCurrency(service.discount)} ={" "}
                <span className="text-cyan-200">{formatCurrency(service.total)}</span>
              </div>
            </div>
            {service.customName ? (
              <p className="mt-2 text-sm text-slate-400">{service.customName}</p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function CategoryBucket({
  title,
  items,
}: {
  title: string;
  items: PatientService[];
}) {
  return (
    <div className="rounded-[1.6rem] border border-white/10 bg-slate-900/70 p-4">
      <h4 className="text-lg font-black text-white">{title}</h4>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">لا توجد عناصر في هذا التصنيف.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-white/10 bg-[#09121f] px-4 py-3 text-sm text-slate-200">
              {item.customName || item.service.name} - {item.quantity} × {formatCurrency(item.unitPrice)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function updateState<T extends Record<string, string>>(
  setter: Dispatch<SetStateAction<T>>,
  key: keyof T,
  value: string,
) {
  setter((current) => ({
    ...current,
    [key]: value,
  }));
}

function handleAttachmentChange(setter: (file: File | null) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    setter(event.target.files?.[0] ?? null);
  };
}

function handlePhotoSelection(
  setFile: (file: File | null) => void,
  setPreview: (value: string) => void,
) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setFile(file);
    if (!file) {
      setPreview("");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPreview(typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsDataURL(file);
  };
}

function groupServicesByDay(services: PatientService[]) {
  const groups = new Map<string, PatientService[]>();
  services.forEach((service) => {
    const dateKey = new Date(service.date).toISOString().slice(0, 10);
    groups.set(dateKey, [...(groups.get(dateKey) ?? []), service]);
  });

  return Array.from(groups.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, items], index) => ({
      date,
      label: `${dayOrdinal(index)} - ${date.replaceAll("-", "/")}`,
      services: items,
      totalCost: items.reduce((sum, item) => sum + (item.total || 0), 0),
    }));
}

function dayOrdinal(index: number) {
  const names = [
    "اليوم الأول",
    "اليوم الثاني",
    "اليوم الثالث",
    "اليوم الرابع",
    "اليوم الخامس",
    "اليوم السادس",
    "اليوم السابع",
  ];

  return names[index] || `اليوم ${index + 1}`;
}

function buildFinancialSummary(selectedCase: PatientCase | null) {
  const approved = selectedCase?.approvals?.reduce((sum, item) => sum + (item.amount || 0), 0) ?? 0;
  const spent = selectedCase?.expenses?.reduce((sum, item) => sum + (item.total || 0), 0) ?? 0;
  const remaining = approved - spent;
  const spendRatio = approved > 0 ? spent / approved : 0;
  const overrun = Math.max(spent - approved, 0);

  let status = "بدون اعتماد";
  let warning = "";

  if (approved === 0) {
    status = "بدون اعتماد";
  } else if (remaining < 0) {
    status = "تجاوز السقف";
  } else if (remaining === 0) {
    status = "منتهي";
  } else if (selectedCase?.approvals?.some((item) => item.type.includes("مفتوح"))) {
    status = "مفتوح";
  } else if (spendRatio >= 0.85) {
    status = "قريب من الانتهاء";
    warning = "هذه الحالة قاربت على انتهاء الاعتماد";
  } else {
    status = "نشط";
  }

  return {
    approved,
    spent,
    remaining: remaining > 0 ? remaining : 0,
    rawRemaining: remaining,
    spendRatio,
    overrun,
    status,
    warning,
  };
}

function getSpendPercentage(financialSummary: ReturnType<typeof buildFinancialSummary>) {
  return Math.max(0, Math.min(100, Math.round(financialSummary.spendRatio * 100)));
}

function getLatestUpdate(patient: PatientDetails, selectedCase: PatientCase | null) {
  const latestDate = [
    selectedCase?.timelines?.[0]?.createdAt,
    selectedCase?.approvals?.[0]?.createdAt,
    selectedCase?.expenses?.[0]?.createdAt,
    selectedCase?.prescriptions?.[0]?.createdAt,
    selectedCase?.createdAt,
  ]
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

  return latestDate ? formatDate(latestDate) : patient.phone || "-";
}

function timelineIcon(action: string) {
  const normalized = action.trim().toLowerCase();
  if (normalized.includes("مريض") || normalized.includes("patient")) return "ش";
  if (normalized.includes("ملف") || normalized.includes("case")) return "ف";
  if (normalized.includes("اعتماد") || normalized.includes("approval")) return "ع";
  if (normalized.includes("خدمة") || normalized.includes("service")) return "خ";
  if (normalized.includes("مرفق") || normalized.includes("attachment")) return "ر";
  if (normalized.includes("ملاحظة") || normalized.includes("note")) return "ن";
  return "•";
}

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "فحوصات";
  if (normalized.includes("radio")) return "أشعة";
  if (normalized.includes("medic")) return "أدوية";
  if (normalized.includes("surg")) return "عمليات";
  if (normalized.includes("emer")) return "طوارئ";
  if (normalized.includes("compan")) return "مرافق";
  if (normalized.includes("finan")) return "مالية";
  if (normalized.includes("admin")) return "إداري";
  return "خدمة طبية";
}

function mapExpenseSourceLabel(source?: string | null, category?: string | null) {
  const sourceValue = String(source || "").trim().toLowerCase();
  const categoryValue = String(category || "").trim().toLowerCase();

  if (sourceValue === "pharmacy" || categoryValue.includes("medic")) return "دواء";
  if (categoryValue.includes("lab")) return "فحص";
  if (categoryValue.includes("radio")) return "أشعة";
  if (categoryValue.includes("surg")) return "عملية";
  if (categoryValue.includes("compan")) return "مرافق";
  if (sourceValue === "internal") return "خدمة";
  return "مصروف";
}

function filterServicesByCategory(services: PatientService[], ...categories: string[]) {
  return services.filter((service) =>
    categories.some((category) => service.service.category.trim().toLowerCase().includes(category)),
  );
}

async function fetchReferenceOptions(type: ReferenceOptionType) {
  const response = await fetch(`/api/reference-options?type=${type}`, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json; charset=utf-8",
    },
  });

  const payload = (await response.json()) as { data?: ReferenceOptionRecord[]; error?: string; message?: string };
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر تحميل القوائم الذكية.");
  }

  return (payload.data ?? []).map(toSmartOption);
}

function toSmartOption(record?: ReferenceOptionRecord | null): SmartSelectOption {
  return {
    value: String(record?.id ?? ""),
    label: record?.name ?? "",
    description: buildOptionDescription(record?.metadata ?? null),
    metadata: (record?.metadata as Record<string, unknown> | null | undefined) ?? null,
  };
}

function mergeOptions(current: SmartSelectOption[], next: SmartSelectOption) {
  if (current.some((option) => option.value === next.value)) {
    return current;
  }

  return [...current, next].sort((a, b) => a.label.localeCompare(b.label, "ar"));
}

function buildOptionDescription(metadata?: Record<string, unknown> | null) {
  if (!metadata) {
    return "";
  }

  const parts = [
    String(metadata.category ?? metadata.city ?? metadata.specialty ?? metadata.supportType ?? "").trim(),
    String(metadata.phone ?? metadata.hospital ?? metadata.providerType ?? "").trim(),
  ].filter(Boolean);

  return parts.join(" - ");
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ar-YE", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const inputClassName =
  "w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/70 focus:ring-1 focus:ring-cyan-300/60";
