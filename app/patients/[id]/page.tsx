"use client";

import { use, useEffect, useMemo, useState } from "react";
import type { ChangeEvent, Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import { fetchAttachments, fetchPatientById } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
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
  quantity: number;
  total: number;
  source?: string | null;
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
  items?: Array<{
    id: number;
    medicationName?: string | null;
    medicine?: string | null;
    quantity?: number | null;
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
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  city?: string | null;
  companionName?: string | null;
  companionPhone?: string | null;
  notes?: string | null;
  cases?: PatientCase[];
};

type ServiceCatalogItem = {
  id: number;
  name: string;
  category: string;
  defaultPrice: number;
  providerType: string;
  notes?: string | null;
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

type ComposerMode = "case" | "service" | "approval" | "attachment" | "note" | null;
type TabId = "summary" | "services" | "finance" | "treatments" | "attachments" | "timeline";
type ReferenceCollections = Record<ReferenceOptionType, SmartSelectOption[]>;

const patientTabs: Array<{ id: TabId; label: string }> = [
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
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patient, setPatient] = useState<PatientDetails | null>(null);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [caseTreatments, setCaseTreatments] = useState<PatientTreatment[]>([]);
  const [references, setReferences] = useState<ReferenceCollections>(emptyReferenceCollections);
  const [loading, setLoading] = useState(true);
  const [referencesLoading, setReferencesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [referencesError, setReferencesError] = useState("");
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("summary");
  const [activeComposer, setActiveComposer] = useState<ComposerMode>(null);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [selectedServices, setSelectedServices] = useState<Record<number, SelectedServiceDraft>>({});
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm);
  const [caseForm, setCaseForm] = useState(defaultCaseForm);
  const [attachmentCategory, setAttachmentCategory] = useState("medical-report");
  const [attachmentNotes, setAttachmentNotes] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [noteForm, setNoteForm] = useState(defaultNoteForm);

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
  const canCreateServiceDefinitions = !!user && canUserPerform(user, "hospitalServices", "create");
  const canUploadAttachments =
    !!user &&
    (canUserPerform(user, "attachments", "create") || canUserPerform(user, "cases", "create"));
  const canAddNotes =
    !!user &&
    (canUserPerform(user, "cases", "create") || canUserPerform(user, "cases", "update"));
  const canManageReferences =
    !!user &&
    (canUserPerform(user, "settings", "create") || canUserPerform(user, "settings", "update"));
  const canEditPrice =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "update"));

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
  const financialSummary = buildFinancialSummary(selectedCase);

  useEffect(() => {
    void Promise.all([loadPatient(), loadReferences()]);
  }, [resolvedParams.id]);

  useEffect(() => {
    if (!activeCaseId) {
      setCaseTreatments([]);
      setAttachments([]);
      return;
    }

    void Promise.all([loadTreatments(activeCaseId), loadAttachments(activeCaseId)]);
  }, [activeCaseId]);

  const loadPatient = async (preferredCaseId?: number | null) => {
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
  };

  const loadReferences = async () => {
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
  };

  const loadTreatments = async (caseId: number) => {
    const payload = await fetchJson<{ data?: PatientTreatment[] }>(
      `/api/patient-cases/${caseId}/treatments`,
    );
    setCaseTreatments(payload.data ?? []);
  };

  const loadAttachments = async (caseId: number) => {
    const records = await fetchAttachments("case", caseId);
    setAttachments(records);
  };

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
    setServiceFilter(filter);
    setActiveComposer("service");
    setActiveTab("services");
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
        await Promise.all([loadTreatments(createdCaseId), loadAttachments(createdCaseId)]);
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
      await Promise.all([loadTreatments(selectedCase.id), loadAttachments(selectedCase.id)]);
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
            <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-bold tracking-[0.22em] text-cyan-300/80">PATIENT FILE</p>
                  <h1 className="mt-3 text-3xl font-black text-white md:text-4xl">{patient.fullName}</h1>
                  <p className="mt-2 text-sm text-slate-400">
                    ملف طبي موحد يضم الحالة الحالية والخدمات اليومية والاعتمادات والمرفقات والسجل الزمني.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <IdentityCard label="الهاتف" value={patient.phone || "-"} />
                  <IdentityCard label="العمر" value={patient.age ? `${patient.age} سنة` : "-"} />
                  <IdentityCard label="المدينة" value={patient.city || "-"} />
                  <IdentityCard label="المرافق" value={patient.companionName || "-"} />
                </div>
              </div>

              <div className="w-full max-w-xl space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <SummaryCard label="الحالة الحالية" value={selectedCase?.status || "بدون ملف"} />
                  <SummaryCard label="إجمالي الاعتماد" value={formatCurrency(financialSummary.approved)} />
                  <SummaryCard label="إجمالي المصروف" value={formatCurrency(financialSummary.spent)} />
                  <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                </div>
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
                  <button
                    type="button"
                    onClick={() => setActiveComposer("case")}
                    className="inline-flex items-center justify-center rounded-2xl bg-cyan-300 px-6 py-3 text-sm font-black text-slate-950"
                  >
                    فتح ملف علاجي
                  </button>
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
                    {canManageApprovals ? (
                      <QuickAction onClick={() => setActiveComposer("approval")}>إضافة اعتماد</QuickAction>
                    ) : null}
                    {canUploadAttachments ? (
                      <QuickAction onClick={() => setActiveComposer("attachment")}>رفع مرفق</QuickAction>
                    ) : null}
                    {canAddNotes ? (
                      <QuickAction onClick={() => setActiveComposer("note")}>تسجيل ملاحظة</QuickAction>
                    ) : null}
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

                {activeTab === "services" ? (
                  <PanelCard
                    title="الخدمات الطبية اليومية"
                    description="الخدمات تظهر داخل الملف حسب اليوم العلاجي وتاريخ التنفيذ."
                  >
                    {servicesByDay.length === 0 ? (
                      <EmptyState
                        title="لا توجد خدمات يومية"
                        description="استخدم الإجراء السريع لإضافة خدمة أو فحص أو أشعة أو دواء."
                      />
                    ) : (
                      <div className="space-y-4">
                        {servicesByDay.map((group) => (
                          <ServiceDayCard key={group.date} dayLabel={group.label} services={group.services} />
                        ))}
                      </div>
                    )}
                  </PanelCard>
                ) : null}

                {activeTab === "finance" ? (
                  <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
                    <PanelCard title="الاعتمادات" description="كل الاعتمادات المرتبطة بالحالة الحالية.">
                      {(selectedCase.approvals?.length ?? 0) === 0 ? (
                        <EmptyState title="لا توجد اعتمادات" description="أضف أول اعتماد من داخل الملف." />
                      ) : (
                        <div className="space-y-3">
                          {selectedCase.approvals?.map((approval) => (
                            <div key={approval.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-black text-white">{approval.type}</p>
                                  <p className="mt-1 text-sm text-slate-400">
                                    {approval.notes || approval.includedServices || "بدون ملاحظات"}
                                  </p>
                                </div>
                                <div className="text-left">
                                  <p className="font-black text-cyan-200">{formatCurrency(approval.amount)}</p>
                                  <p className="mt-1 text-xs text-slate-400">{formatDate(approval.createdAt)}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </PanelCard>

                    <PanelCard title="المصروفات" description="المصروفات التي نشأت تلقائيًا من الخدمات والمصروفات الطبية.">
                      {(selectedCase.expenses?.length ?? 0) === 0 ? (
                        <EmptyState title="لا توجد مصروفات" description="ستظهر هنا تلقائيًا عند إضافة الخدمات." />
                      ) : (
                        <div className="space-y-3">
                          {selectedCase.expenses?.map((expense) => (
                            <div key={expense.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-black text-white">{expense.service?.name || expense.description || "مصروف طبي"}</p>
                                  <p className="mt-1 text-sm text-slate-400">{translateCategory(expense.category)}</p>
                                </div>
                                <div className="text-left">
                                  <p className="font-black text-cyan-200">{formatCurrency(expense.total)}</p>
                                  <p className="mt-1 text-xs text-slate-400">{formatDate(expense.createdAt)}</p>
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
                                </div>
                                <div className="text-left text-xs text-slate-400">{formatDate(treatment.createdAt)}</div>
                              </div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {(treatment.items ?? []).map((item) => (
                                  <span key={item.id} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
                                    {item.medicationName || item.medicine || "دواء"} x {item.quantity || 1}
                                  </span>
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
                              <div>
                                <p className="font-black text-white">{timeline.action}</p>
                                <p className="mt-1 text-sm text-slate-400">{timeline.description || "-"}</p>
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
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-100 transition hover:bg-cyan-300/10 hover:text-cyan-100"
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
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl px-4 py-3 text-right text-sm font-bold transition ${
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
  services,
}: {
  dayLabel: string;
  services: PatientService[];
}) {
  return (
    <div className="rounded-[1.6rem] border border-white/10 bg-slate-900/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-lg font-black text-white">{dayLabel}</h4>
        <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-bold text-cyan-200">
          {services.length} خدمة
        </span>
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

  return {
    approved,
    spent,
    remaining: remaining > 0 ? remaining : 0,
    status:
      approved === 0 ? "بدون اعتماد" : remaining < 0 ? "متجاوز" : remaining === 0 ? "مستنفد" : "ضمن السقف",
  };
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
