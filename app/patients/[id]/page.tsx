"use client";

import { use, useEffect, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { fetchAttachments, fetchPatientById } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AttachmentRecord } from "@/types/attachment";

type PatientApproval = {
  id: number;
  approvalNumber: string;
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

const patientTabs = [
  { id: "summary", label: "الملخص" },
  { id: "services", label: "الخدمات الطبية اليومية" },
  { id: "finance", label: "الاعتمادات والمالية" },
  { id: "treatments", label: "الأدوية والعلاجات" },
  { id: "attachments", label: "المرفقات" },
  { id: "timeline", label: "Timeline" },
] as const;

const quickServiceFilters = {
  service: "all",
  lab: "lab",
  radiology: "radiology",
  medication: "medication",
  medical: "medical",
} as const;

const approvalTypes = [
  "اعتماد كلي",
  "اعتماد بسقف",
  "اعتماد جزئي",
  "اعتماد يومي",
  "اعتماد مفتوح",
  "اعتماد إضافي",
] as const;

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

export default function PatientDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patient, setPatient] = useState<PatientDetails | null>(null);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceCatalogItem[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [caseTreatments, setCaseTreatments] = useState<PatientTreatment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<(typeof patientTabs)[number]["id"]>("summary");
  const [activeComposer, setActiveComposer] = useState<"service" | "approval" | "attachment" | "note" | null>(null);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [selectedServices, setSelectedServices] = useState<Record<number, SelectedServiceDraft>>({});
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm);
  const [attachmentCategory, setAttachmentCategory] = useState("medical-report");
  const [attachmentNotes, setAttachmentNotes] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [noteForm, setNoteForm] = useState(defaultNoteForm);

  const canCreateCases = !!user && canUserPerform(user, "cases", "create");
  const canUpdateCases =
    !!user &&
    (canUserPerform(user, "cases", "update") || canUserPerform(user, "cases", "create"));
  const canManageApprovals =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "create"));
  const canAddServices =
    !!user &&
    (canUserPerform(user, "cases", "create") || canUserPerform(user, "hospitalServices", "create"));
  const canUploadAttachments =
    !!user &&
    (canUserPerform(user, "attachments", "create") || canUserPerform(user, "cases", "create"));
  const canEditPrice =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "update"));

  const selectedCase = patient?.cases?.find((item) => item.id === activeCaseId) ?? null;
  const servicesByDay = groupServicesByDay(selectedCase?.services ?? []);
  const filteredCatalog = servicesCatalog.filter((service) => matchesCategory(service.category, serviceFilter));
  const financialSummary = buildFinancialSummary(selectedCase);

  const loadPatient = async (preferredCaseId?: number | null) => {
    setLoading(true);
    setError("");

    try {
      const [patientPayload, servicePayload] = await Promise.all([
        fetchPatientById(Number(resolvedParams.id)),
        fetchJson<{ data?: ServiceCatalogItem[] }>("/api/services"),
      ]);

      const nextPatient = patientPayload as PatientDetails;
      setPatient(nextPatient);
      setServicesCatalog(servicePayload.data ?? []);

      const nextCaseId = preferredCaseId ?? activeCaseId ?? nextPatient.cases?.[0]?.id ?? null;
      setActiveCaseId(nextCaseId);

      if (nextCaseId) {
        await Promise.all([loadTreatments(nextCaseId), loadAttachments(nextCaseId)]);
      } else {
        setCaseTreatments([]);
        setAttachments([]);
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "تعذر تحميل ملف المريض.");
    } finally {
      setLoading(false);
    }
  };

  const loadTreatments = async (caseId: number) => {
    const payload = await fetchJson<{ data?: PatientTreatment[] }>(`/api/patient-cases/${caseId}/treatments`);
    setCaseTreatments(payload.data ?? []);
  };

  const loadAttachments = async (caseId: number) => {
    const records = await fetchAttachments("case", caseId);
    setAttachments(records);
  };

  useEffect(() => {
    void loadPatient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedParams.id]);

  useEffect(() => {
    if (!activeCaseId) return;
    void Promise.all([loadTreatments(activeCaseId), loadAttachments(activeCaseId)]);
  }, [activeCaseId]);

  const openServiceComposer = (filter: string) => {
    setServiceFilter(filter);
    setActiveComposer("service");
    setActiveTab("services");
  };

  const toggleServiceSelection = (service: ServiceCatalogItem) => {
    setSelectedServices((current) => {
      if (current[service.id]) {
        const next = { ...current };
        delete next[service.id];
        return next;
      }

      return {
        ...current,
        [service.id]: {
          serviceId: service.id,
          quantity: "1",
          unitPrice: String(service.defaultPrice || 0),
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

  const handleAddServices = async () => {
    if (!selectedCase) return;

    const rows = Object.values(selectedServices);
    if (rows.length === 0) {
      toast.error("لا توجد خدمات محددة", "اختر أكثر من خدمة أو خدمة واحدة على الأقل قبل الحفظ.");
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
      toast.success("تمت إضافة الخدمات", "تم ربط الخدمات اليومية والمصروفات والملخص المالي بنجاح.");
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
    if (!selectedCase) return;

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
      toast.success("تمت إضافة الاعتماد", "تحدث الملخص المالي والخط الزمني مباشرة.");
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
      await loadPatient(selectedCase.id);
      toast.success("تم رفع المرفق", "المرفق يظهر الآن داخل ملف المريض نفسه.");
    } catch (uploadError) {
      toast.error(
        "تعذر رفع المرفق",
        uploadError instanceof Error ? uploadError.message : "فشل رفع المرفق.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCase || !noteForm.note.trim()) return;

    setSaving(true);
    try {
      await postJson(`/api/patient-cases/${selectedCase.id}/timeline`, {
        note: noteForm.note.trim(),
      });
      setNoteForm(defaultNoteForm);
      setActiveComposer(null);
      await loadPatient(selectedCase.id);
      toast.success("تم تسجيل الملاحظة", "أضيفت الملاحظة إلى الخط الزمني للملف الطبي.");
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
                    ملف طبي موحد يضم الحالة الحالية، الخدمات اليومية، الاعتمادات، المصروفات، والمرفقات في صفحة واحدة.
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
                  {(patient.cases?.length ?? 0) === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">لا توجد حالات علاجية مرتبطة بهذا المريض بعد.</p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-slate-950/65 p-5">
            <div className="flex flex-wrap gap-3">
              <QuickAction onClick={() => openServiceComposer(quickServiceFilters.service)} disabled={!selectedCase || !canAddServices}>
                إضافة خدمة
              </QuickAction>
              <QuickAction onClick={() => openServiceComposer(quickServiceFilters.lab)} disabled={!selectedCase || !canAddServices}>
                إضافة فحص
              </QuickAction>
              <QuickAction onClick={() => openServiceComposer(quickServiceFilters.radiology)} disabled={!selectedCase || !canAddServices}>
                إضافة أشعة
              </QuickAction>
              <QuickAction onClick={() => openServiceComposer(quickServiceFilters.medication)} disabled={!selectedCase || !canAddServices}>
                إضافة دواء
              </QuickAction>
              <QuickAction
                onClick={() => {
                  setActiveComposer("approval");
                  setActiveTab("finance");
                }}
                disabled={!selectedCase || !canManageApprovals}
              >
                إضافة اعتماد
              </QuickAction>
              <QuickAction
                onClick={() => {
                  setActiveComposer("attachment");
                  setActiveTab("attachments");
                }}
                disabled={!selectedCase || !canUploadAttachments}
              >
                رفع مرفق
              </QuickAction>
              <QuickAction
                onClick={() => {
                  setActiveComposer("note");
                  setActiveTab("timeline");
                }}
                disabled={!selectedCase || !canUpdateCases}
              >
                تسجيل ملاحظة
              </QuickAction>
            </div>
          </section>

          {selectedCase ? (
            <section className="space-y-5">
              {activeComposer === "service" ? (
                <PanelCard title="إضافة خدمات طبية للمريض" description="اختر عدة خدمات دفعة واحدة من جدول الخدمات الحقيقي، وحدد تفاصيل كل خدمة قبل حفظ اليوم العلاجي.">
                  <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
                    <div className="space-y-4">
                      <Field label="تاريخ الخدمة">
                        <input
                          type="date"
                          value={serviceDate}
                          onChange={(event) => setServiceDate(event.target.value)}
                          className={inputClassName}
                        />
                      </Field>
                      <div className="grid gap-2">
                        <FilterButton active={serviceFilter === "all"} onClick={() => setServiceFilter("all")}>
                          كل الخدمات
                        </FilterButton>
                        <FilterButton active={serviceFilter === "lab"} onClick={() => setServiceFilter("lab")}>
                          فحوصات
                        </FilterButton>
                        <FilterButton active={serviceFilter === "radiology"} onClick={() => setServiceFilter("radiology")}>
                          أشعة
                        </FilterButton>
                        <FilterButton active={serviceFilter === "medication"} onClick={() => setServiceFilter("medication")}>
                          أدوية
                        </FilterButton>
                        <FilterButton active={serviceFilter === "medical"} onClick={() => setServiceFilter("medical")}>
                          خدمات طبية
                        </FilterButton>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {filteredCatalog.map((service) => {
                          const selected = selectedServices[service.id];
                          return (
                            <button
                              key={service.id}
                              type="button"
                              onClick={() => toggleServiceSelection(service)}
                              className={`rounded-[1.4rem] border p-4 text-right transition ${
                                selected
                                  ? "border-cyan-300/40 bg-cyan-300/10"
                                  : "border-white/10 bg-slate-900/60"
                              }`}
                            >
                              <p className="text-xs font-bold text-cyan-200/80">{translateCategory(service.category)}</p>
                              <h4 className="mt-2 font-black text-white">{service.name}</h4>
                              <p className="mt-2 text-sm text-slate-400">{formatCurrency(service.defaultPrice)}</p>
                            </button>
                          );
                        })}
                      </div>

                      {Object.values(selectedServices).length > 0 ? (
                        <div className="space-y-3">
                          {Object.values(selectedServices).map((item) => {
                            const service = servicesCatalog.find((entry) => entry.id === item.serviceId);
                            const total =
                              Number(item.quantity || 0) * Number(item.unitPrice || 0) - Number(item.discount || 0);
                            return (
                              <div key={item.serviceId} className="rounded-[1.4rem] border border-white/10 bg-slate-900/70 p-4">
                                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-black text-white">{service?.name}</p>
                                    <p className="mt-1 text-sm text-slate-400">{translateCategory(service?.category || "")}</p>
                                  </div>
                                  <div className="text-left">
                                    <p className="text-xs text-slate-400">الإجمالي</p>
                                    <p className="font-black text-cyan-200">{formatCurrency(total)}</p>
                                  </div>
                                </div>

                                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                                  <Field label="الكمية">
                                    <input
                                      type="number"
                                      value={item.quantity}
                                      onChange={(event) =>
                                        updateSelectedService(item.serviceId, "quantity", event.target.value)
                                      }
                                      className={inputClassName}
                                    />
                                  </Field>
                                  <Field label="السعر">
                                    <input
                                      type="number"
                                      value={item.unitPrice}
                                      disabled={!canEditPrice}
                                      onChange={(event) =>
                                        updateSelectedService(item.serviceId, "unitPrice", event.target.value)
                                      }
                                      className={`${inputClassName} disabled:opacity-50`}
                                    />
                                  </Field>
                                  <Field label="الخصم">
                                    <input
                                      type="number"
                                      value={item.discount}
                                      onChange={(event) =>
                                        updateSelectedService(item.serviceId, "discount", event.target.value)
                                      }
                                      className={inputClassName}
                                    />
                                  </Field>
                                  <Field label="ملاحظات">
                                    <input
                                      value={item.notes}
                                      onChange={(event) =>
                                        updateSelectedService(item.serviceId, "notes", event.target.value)
                                      }
                                      className={inputClassName}
                                    />
                                  </Field>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <PanelActions
                    onClose={() => setActiveComposer(null)}
                    onSubmit={() => void handleAddServices()}
                    disabled={saving || Object.keys(selectedServices).length === 0}
                    submitLabel={saving ? "جارٍ حفظ اليوم العلاجي..." : "حفظ الخدمات اليومية"}
                  />
                </PanelCard>
              ) : null}

              {activeComposer === "approval" ? (
                <PanelCard title="إضافة اعتماد للحالة" description="يُربط الاعتماد مباشرة بالحالة العلاجية الحالية ويظهر في تبويب المالية والخط الزمني.">
                  <form onSubmit={handleAddApproval} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                    <Field label="عدد الأيام">
                      <input
                        type="number"
                        value={approvalForm.dayLimit}
                        onChange={(event) => updateState(setApprovalForm, "dayLimit", event.target.value)}
                        className={inputClassName}
                      />
                    </Field>
                    <div className="md:col-span-2 xl:col-span-3">
                      <Field label="البنود المشمولة">
                        <input
                          value={approvalForm.includedServices}
                          onChange={(event) =>
                            updateState(setApprovalForm, "includedServices", event.target.value)
                          }
                          placeholder="فحوصات، أشعة، أدوية، عمليات..."
                          className={inputClassName}
                        />
                      </Field>
                    </div>
                    <div className="md:col-span-2 xl:col-span-3">
                      <Field label="ملاحظات">
                        <textarea
                          rows={4}
                          value={approvalForm.notes}
                          onChange={(event) => updateState(setApprovalForm, "notes", event.target.value)}
                          className={inputClassName}
                        />
                      </Field>
                    </div>
                    <div className="md:col-span-2 xl:col-span-3">
                      <PanelActions
                        onClose={() => setActiveComposer(null)}
                        disabled={saving}
                        submitLabel={saving ? "جارٍ إضافة الاعتماد..." : "حفظ الاعتماد"}
                      />
                    </div>
                  </form>
                </PanelCard>
              ) : null}

              {activeComposer === "attachment" ? (
                <PanelCard title="رفع مرفق داخل الملف الطبي" description="المرفقات تُحفظ داخل ملف المريض والحالة الحالية وتظهر مباشرة في تبويب المرفقات.">
                  <form onSubmit={handleUploadAttachment} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <Field label="نوع المرفق">
                      <select
                        value={attachmentCategory}
                        onChange={(event) => setAttachmentCategory(event.target.value)}
                        className={inputClassName}
                      >
                        <option value="medical-report">تقرير طبي</option>
                        <option value="invoice">فاتورة</option>
                        <option value="approval">اعتماد</option>
                        <option value="identity">هوية</option>
                        <option value="other">أخرى</option>
                      </select>
                    </Field>
                    <Field label="الملف">
                      <input type="file" onChange={handleAttachmentChange(setAttachmentFile)} className={inputClassName} />
                    </Field>
                    <div className="md:col-span-2 xl:col-span-3">
                      <Field label="ملاحظات">
                        <textarea
                          rows={4}
                          value={attachmentNotes}
                          onChange={(event) => setAttachmentNotes(event.target.value)}
                          className={inputClassName}
                        />
                      </Field>
                    </div>
                    <div className="md:col-span-2 xl:col-span-3">
                      <PanelActions
                        onClose={() => setActiveComposer(null)}
                        disabled={saving || !attachmentFile}
                        submitLabel={saving ? "جارٍ رفع المرفق..." : "رفع المرفق"}
                      />
                    </div>
                  </form>
                </PanelCard>
              ) : null}

              {activeComposer === "note" ? (
                <PanelCard title="تسجيل ملاحظة داخل الملف الطبي" description="الملاحظة تُسجل كحدث رسمي داخل الخط الزمني للحالة الحالية.">
                  <form onSubmit={handleAddNote} className="space-y-4">
                    <Field label="الملاحظة">
                      <textarea
                        rows={4}
                        value={noteForm.note}
                        onChange={(event) => setNoteForm({ note: event.target.value })}
                        className={inputClassName}
                      />
                    </Field>
                    <PanelActions
                      onClose={() => setActiveComposer(null)}
                      disabled={saving || !noteForm.note.trim()}
                      submitLabel={saving ? "جارٍ تسجيل الملاحظة..." : "حفظ الملاحظة"}
                    />
                  </form>
                </PanelCard>
              ) : null}

              <section className="rounded-[2rem] border border-white/10 bg-slate-950/65 p-5">
                <div className="mb-5 flex flex-wrap gap-2">
                  {patientTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                        activeTab === tab.id
                          ? "bg-cyan-300 text-slate-950"
                          : "border border-white/10 bg-white/5 text-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === "summary" ? (
                  <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
                    <div className="space-y-5">
                      <PanelCard title="الملف العلاجي الحالي" description="عرض سريع للحالة الحالية بدون إظهارها كصفحات منفصلة مشتتة.">
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                          <SummaryCard label="التشخيص" value={selectedCase.disease?.name || "-"} />
                          <SummaryCard label="المستشفى" value={selectedCase.hospital || "-"} />
                          <SummaryCard label="الطبيب" value={selectedCase.doctor || "-"} />
                          <SummaryCard label="نوع الحالة" value={selectedCase.caseType} />
                          <SummaryCard label="الداعم" value={selectedCase.sponsor || "-"} />
                          <SummaryCard label="التكلفة التقديرية" value={formatCurrency(selectedCase.estimatedCost)} />
                        </div>
                      </PanelCard>

                      <PanelCard title="آخر الخدمات المضافة" description="ملخص سريع لآخر يوم علاجي داخل الملف الطبي.">
                        {servicesByDay.length === 0 ? (
                          <EmptyState title="لا توجد خدمات يومية" description="ابدأ من زر إضافة خدمة لإدخال اليوم العلاجي الأول." />
                        ) : (
                          <ServiceDayCard dayLabel={servicesByDay[0].label} services={servicesByDay[0].services} />
                        )}
                      </PanelCard>
                    </div>

                    <PanelCard title="نظرة مالية" description="صورة سريعة للوضع المالي الحالي للحالة.">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <SummaryCard label="إجمالي الاعتماد" value={formatCurrency(financialSummary.approved)} />
                        <SummaryCard label="إجمالي المصروف" value={formatCurrency(financialSummary.spent)} />
                        <SummaryCard label="المتبقي" value={formatCurrency(financialSummary.remaining)} />
                        <SummaryCard label="الحالة المالية" value={financialSummary.status} />
                      </div>
                    </PanelCard>
                  </div>
                ) : null}

                {activeTab === "services" ? (
                  <div className="space-y-4">
                    {servicesByDay.length === 0 ? (
                      <EmptyState title="لا توجد خدمات يومية" description="ستظهر الخدمات هنا مجمعة حسب اليوم العلاجي." />
                    ) : (
                      servicesByDay.map((day) => (
                        <ServiceDayCard key={day.date} dayLabel={day.label} services={day.services} />
                      ))
                    )}
                  </div>
                ) : null}

                {activeTab === "finance" ? (
                  <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
                    <PanelCard title="الاعتمادات" description="كل اعتماد مرتبط بهذه الحالة العلاجية الحالية فقط.">
                      {(selectedCase.approvals?.length ?? 0) === 0 ? (
                        <EmptyState title="لا توجد اعتمادات" description="أضف أول اعتماد مالي من الإجراء السريع أعلى الصفحة." />
                      ) : (
                        <div className="space-y-3">
                          {selectedCase.approvals?.map((approval) => (
                            <div key={approval.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-black text-white">{approval.type}</p>
                                  <p className="mt-1 text-sm text-slate-400">
                                    {approval.includedServices || approval.notes || "بدون ملاحظات"}
                                  </p>
                                </div>
                                <div className="text-left">
                                  <p className="font-black text-cyan-200">{formatCurrency(approval.amount)}</p>
                                  <p className="mt-1 text-xs text-slate-400">{approval.dayLimit ? `${approval.dayLimit} يوم` : "بدون حد أيام"}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </PanelCard>

                    <PanelCard title="المصروفات الناتجة" description="كل خدمة مضافة تُنشئ مصروفها تلقائيًا وتنعكس هنا مباشرة.">
                      {(selectedCase.expenses?.length ?? 0) === 0 ? (
                        <EmptyState title="لا توجد مصروفات" description="عند إضافة الخدمات اليومية ستظهر المصروفات هنا تلقائيًا." />
                      ) : (
                        <div className="space-y-3">
                          {selectedCase.expenses?.map((expense) => (
                            <div key={expense.id} className="rounded-[1.3rem] border border-white/10 bg-slate-900/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-black text-white">{translateCategory(expense.category)}</p>
                                  <p className="mt-1 text-sm text-slate-400">
                                    {expense.service?.name || expense.description || "بدون وصف"}
                                  </p>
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

                    <PanelCard title="الوصفات والعلاجات" description="الوصفات الصادرة من الصيدلية للقراءة داخل ملف المريض.">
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
                  <PanelCard title="مرفقات الملف الطبي" description="كل المرفقات الخاصة بالحالة الحالية تظهر داخل الملف نفسه بدون صفحة منفصلة.">
                    {attachments.length === 0 ? (
                      <EmptyState title="لا توجد مرفقات" description="استخدم زر رفع مرفق لإضافة أول مستند للحالة الحالية." />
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
                  <PanelCard title="الخط الزمني" description="سجل موحّد للحالة يشمل الإنشاء، الاعتمادات، الخدمات، المرفقات، والملاحظات.">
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
            </section>
          ) : (
            <section className="rounded-[2rem] border border-white/10 bg-slate-950/60 p-8">
              <EmptyState
                title="لا يوجد ملف علاجي بعد"
                description={
                  canCreateCases
                    ? "أضف ملفًا علاجيًا لهذا المريض حتى تبدأ إدارة الاعتمادات والخدمات اليومية من نفس الصفحة."
                    : "هذا المريض لا يملك حالة علاجية مرتبطة حتى الآن."
                }
              />
            </section>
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
    </ProtectedPage>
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
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-100 transition hover:bg-cyan-300/10 hover:text-cyan-100 disabled:cursor-not-allowed disabled:opacity-40"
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
        active
          ? "bg-cyan-300/10 text-cyan-200"
          : "border border-white/10 bg-white/5 text-slate-300"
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
  setter: React.Dispatch<React.SetStateAction<T>>,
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
      approved === 0
        ? "بدون اعتماد"
        : remaining < 0
          ? "متجاوز"
          : remaining === 0
            ? "مستنفد"
            : "ضمن السقف",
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

function matchesCategory(category: string, filter: string) {
  if (filter === "all") return true;
  const normalized = category.trim().toLowerCase();
  return normalized.includes(filter);
}

function filterServicesByCategory(services: PatientService[], ...categories: string[]) {
  return services.filter((service) =>
    categories.some((category) => service.service.category.trim().toLowerCase().includes(category)),
  );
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
