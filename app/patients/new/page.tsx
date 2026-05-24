"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import ProtectedPage from "@/components/layout/protected-page";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { ReferenceOptionRecord, ReferenceOptionType } from "@/types/reference-option";

type PatientFormState = {
  fullName: string;
  phone: string;
  age: string;
  gender: string;
  city: string;
  companionName: string;
  companionPhone: string;
  notes: string;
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

type ReferenceCollections = Record<ReferenceOptionType, SmartSelectOption[]>;
type ApiEnvelope = {
  error?: string;
  message?: string;
};

const MAX_PATIENT_PHOTO_SIZE_BYTES = 2 * 1024 * 1024;

const defaultPatientForm: PatientFormState = {
  fullName: "",
  phone: "",
  age: "",
  gender: "ذكر",
  city: "",
  companionName: "",
  companionPhone: "",
  notes: "",
};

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

const approvalTypes = [
  "اعتماد كلي",
  "اعتماد بسقف",
  "اعتماد جزئي",
  "اعتماد يومي",
  "اعتماد مفتوح",
  "اعتماد إضافي",
] as const;

const emptyReferenceCollections: ReferenceCollections = {
  hospital: [],
  doctor: [],
  disease: [],
  sponsor: [],
  caseType: [],
  service: [],
};

export default function NewPatientPage() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [patientForm, setPatientForm] = useState(defaultPatientForm);
  const [caseForm, setCaseForm] = useState(defaultCaseForm);
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm);
  const [references, setReferences] = useState<ReferenceCollections>(emptyReferenceCollections);
  const [referencesLoading, setReferencesLoading] = useState(true);
  const [referencesError, setReferencesError] = useState("");
  const [openCareFile, setOpenCareFile] = useState(false);
  const [openInitialApproval, setOpenInitialApproval] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeStep, setActiveStep] = useState<number>(1);

  const canCreateCases = !!user && canUserPerform(user, "cases", "create");
  const canCreateApproval =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "create"));
  const canManageReferences =
    !!user &&
    (canUserPerform(user, "settings", "create") || canUserPerform(user, "settings", "update"));

  useEffect(() => {
    void loadReferences();
  }, []);

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const loadReferences = async () => {
    setReferencesLoading(true);
    setReferencesError("");

    try {
      const [hospitals, doctors, diseases, sponsors, caseTypes] = await Promise.all([
        fetchReferenceOptions("hospital"),
        fetchReferenceOptions("doctor"),
        fetchReferenceOptions("disease"),
        fetchReferenceOptions("sponsor"),
        fetchReferenceOptions("caseType"),
      ]);

      setReferences({
        hospital: hospitals,
        doctor: doctors,
        disease: diseases,
        sponsor: sponsors,
        caseType: caseTypes,
        service: [],
      });
    } catch (loadFailure) {
      setReferencesError(
        loadFailure instanceof Error ? loadFailure.message : "تعذر تحميل القوائم الذكية.",
      );
    } finally {
      setReferencesLoading(false);
    }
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

  const validateStep = (step: number): boolean => {
    setError("");
    if (step === 1) {
      if (!patientForm.fullName.trim()) {
        setError("اسم المريض مطلوب في الخطوة الأولى.");
        return false;
      }
    }
    if (step === 2) {
      if (openInitialApproval && !openCareFile) {
        setError("لا يمكن إضافة اعتماد أولي بدون فتح ملف علاجي أولًا.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(activeStep)) {
      setActiveStep((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    setError("");
    setActiveStep((prev) => prev - 1);
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep === activeStep) return;

    // Validate preceding steps before jumping forward
    if (targetStep > activeStep) {
      for (let s = activeStep; s < targetStep; s++) {
        if (!validateStep(s)) return;
      }
    }

    setError("");
    setActiveStep(targetStep);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Validate all steps
    if (!validateStep(1) || !validateStep(2)) {
      return;
    }

    if (photoFile && photoFile.size > MAX_PATIENT_PHOTO_SIZE_BYTES) {
      setError("حجم الصورة كبير جدًا، اختر صورة أصغر.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const patientResponse = await postJson<{ data?: { id: number } }>("/api/patients", {
        ...patientForm,
        age: patientForm.age ? Number(patientForm.age) : null,
      });

      const patientId = patientResponse.data?.id;
      if (!patientId) {
        throw new Error("تعذر إنشاء ملف المريض.");
      }

      if (photoFile) {
        await uploadPatientPhoto(patientId, patientForm.fullName, photoFile);
      }

      let caseId: number | null = null;

      if (openCareFile && canCreateCases) {
        const createdCase = await postJson<{ data?: { id: number } }>("/api/patient-cases", {
          patientId,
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

        caseId = createdCase.data?.id ?? null;
      }

      if (openInitialApproval && caseId && canCreateApproval) {
        await postJson(`/api/patient-cases/${caseId}/approvals`, {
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
      }

      router.push(`/patients/${patientId}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "تعذر حفظ الملف الطبي.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProtectedPage section="patients">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Header Block */}
        <div className="mb-6 flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-slate-950/60 p-6 shadow-[0_24px_80px_rgba(2,8,23,0.35)] lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-bold tracking-[0.22em] text-cyan-300/80">PATIENT INTAKE</p>
            <h1 className="mt-3 text-3xl font-black text-white md:text-4xl">استمارة الملف الطبي الموحد</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-400">
              أنشئ المريض، وافتح ملفه العلاجي، وأضف الاعتماد الأولي من نفس الاستمارة بدون
              الانتقال إلى صفحات أخرى.
            </p>
          </div>
          <Link
            href="/patients"
            className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
          >
            العودة إلى المرضى
          </Link>
        </div>

        {/* Step Indicator Progress Bar */}
        <div className="mb-8 rounded-[2rem] border border-white/10 bg-[#07111f]/90 p-5 backdrop-blur-md shadow-[0_12px_40px_rgba(15,23,42,0.2)]">
          <div className="relative flex items-center justify-between">
            {/* Background Line */}
            <div className="absolute top-[20px] left-0 right-0 h-1 -translate-y-1/2 bg-slate-800" />
            {/* Active Progress Line (RTL-aware right growth) */}
            <div
              className="absolute top-[20px] right-0 h-1 -translate-y-1/2 bg-cyan-400 transition-all duration-300"
              style={{
                width: activeStep === 1 ? "0%" : activeStep === 2 ? "50%" : "100%",
              }}
            />

            {/* Step 1 */}
            <button
              type="button"
              onClick={() => handleStepClick(1)}
              className="relative z-10 flex flex-col items-center gap-2 focus:outline-none"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-black transition-all duration-300 ${
                  activeStep >= 1
                    ? "border-cyan-400 bg-cyan-950 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.3)]"
                    : "border-slate-700 bg-slate-900 text-slate-500"
                }`}
              >
                ١
              </div>
              <span
                className={`text-xs font-bold transition-colors ${
                  activeStep >= 1 ? "text-cyan-300 font-black" : "text-slate-500"
                }`}
              >
                البيانات الشخصية والصورة
              </span>
            </button>

            {/* Step 2 */}
            <button
              type="button"
              onClick={() => handleStepClick(2)}
              className="relative z-10 flex flex-col items-center gap-2 focus:outline-none"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-black transition-all duration-300 ${
                  activeStep >= 2
                    ? "border-cyan-400 bg-cyan-950 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.3)]"
                    : "border-slate-700 bg-slate-900 text-slate-500"
                }`}
              >
                ٢
              </div>
              <span
                className={`text-xs font-bold transition-colors ${
                  activeStep >= 2 ? "text-cyan-300 font-black" : "text-slate-500"
                }`}
              >
                الملف العلاجي
              </span>
            </button>

            {/* Step 3 */}
            <button
              type="button"
              onClick={() => handleStepClick(3)}
              className="relative z-10 flex flex-col items-center gap-2 focus:outline-none"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-black transition-all duration-300 ${
                  activeStep >= 3
                    ? "border-cyan-400 bg-cyan-950 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.3)]"
                    : "border-slate-700 bg-slate-900 text-slate-500"
                }`}
              >
                ٣
              </div>
              <span
                className={`text-xs font-bold transition-colors ${
                  activeStep >= 3 ? "text-cyan-300 font-black" : "text-slate-500"
                }`}
              >
                الاعتماد المالي الأولي
              </span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="mb-5 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1: Personal Data & Picture */}
          {activeStep === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-250">
              <FormSection
                title="صورة المريض"
                description="ارفع صورة المريض الآن لتظهر مباشرة في بطاقة الملف وقائمة المرضى."
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <PatientAvatarPreview name={patientForm.fullName || "مريض جديد"} photoPreview={photoPreview} />
                  <div className="space-y-3">
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10">
                      اختيار صورة
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoSelection({
                          setFile: setPhotoFile,
                          setPreview: setPhotoPreview,
                          setError,
                          maxSizeBytes: MAX_PATIENT_PHOTO_SIZE_BYTES,
                          currentPreview: photoPreview,
                        })}
                        className="hidden"
                      />
                    </label>
                    {photoFile ? (
                      <p className="text-sm text-slate-400">{photoFile.name}</p>
                    ) : (
                      <p className="text-sm text-slate-400">يمكنك إنشاء المريض بدون صورة إذا لزم الأمر.</p>
                    )}
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="بطاقة بيانات المريض"
                description="البيانات الأساسية التي سيعتمد عليها ملف المريض داخل النظام."
              >
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <Field label="الاسم الكامل *">
                    <input
                      required
                      value={patientForm.fullName}
                      onChange={(event) => updateState(setPatientForm, "fullName", event.target.value)}
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="الهاتف">
                    <input
                      value={patientForm.phone}
                      onChange={(event) => updateState(setPatientForm, "phone", event.target.value)}
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="العمر">
                    <input
                      type="number"
                      value={patientForm.age}
                      onChange={(event) => updateState(setPatientForm, "age", event.target.value)}
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="الجنس">
                    <select
                      value={patientForm.gender}
                      onChange={(event) => updateState(setPatientForm, "gender", event.target.value)}
                      className={inputClassName}
                    >
                      <option value="ذكر">ذكر</option>
                      <option value="أنثى">أنثى</option>
                    </select>
                  </Field>
                  <Field label="المدينة">
                    <input
                      value={patientForm.city}
                      onChange={(event) => updateState(setPatientForm, "city", event.target.value)}
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="اسم المرافق">
                    <input
                      value={patientForm.companionName}
                      onChange={(event) =>
                        updateState(setPatientForm, "companionName", event.target.value)
                      }
                      className={inputClassName}
                    />
                  </Field>
                  <Field label="هاتف المرافق">
                    <input
                      value={patientForm.companionPhone}
                      onChange={(event) =>
                        updateState(setPatientForm, "companionPhone", event.target.value)
                      }
                      className={inputClassName}
                    />
                  </Field>
                </div>
                <Field label="ملاحظات">
                  <textarea
                    rows={4}
                    value={patientForm.notes}
                    onChange={(event) => updateState(setPatientForm, "notes", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
              </FormSection>
            </div>
          )}

          {/* STEP 2: Medical Case File */}
          {activeStep === 2 && (
            <div className="animate-in fade-in slide-in-from-bottom-3 duration-250">
              <FormSection
                title="فتح ملف علاجي مباشرة"
                description="اختياري. فعّل هذا القسم إذا كنت تريد إنشاء الحالة العلاجية بعد حفظ بيانات المريض."
                aside={
                  <Toggle
                    checked={openCareFile}
                    onChange={() => setOpenCareFile((current) => !current)}
                    disabled={!canCreateCases}
                    label={canCreateCases ? "فتح الملف العلاجي" : "ليس لديك صلاحية فتح ملف علاجي"}
                  />
                }
              >
                {openCareFile ? (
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
                          estimatedCost:
                            current.estimatedCost ||
                            String(option?.metadata?.defaultCost ?? ""),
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
                        onChange={(event) =>
                          updateState(setCaseForm, "estimatedCost", event.target.value)
                        }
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

                    <div className="md:col-span-2 xl:col-span-3">
                      <Field label="ملاحظات الحالة">
                        <textarea
                          rows={4}
                          value={caseForm.notes}
                          onChange={(event) => updateState(setCaseForm, "notes", event.target.value)}
                          className={inputClassName}
                        />
                      </Field>
                    </div>
                  </div>
                ) : (
                  <SectionHint text="يمكنك حفظ المريض أولًا ثم فتح الملف العلاجي لاحقًا من صفحة ملف المريض." />
                )}
              </FormSection>
            </div>
          )}

          {/* STEP 3: Initial Approval */}
          {activeStep === 3 && (
            <div className="animate-in fade-in slide-in-from-bottom-3 duration-250">
              <FormSection
                title="إضافة اعتماد أولي"
                description="اختياري. إذا أضفت اعتمادًا هنا فسيتم ربطه تلقائيًا بالحالة التي ستنشأ في نفس العملية."
                aside={
                  <Toggle
                    checked={openInitialApproval}
                    onChange={() => setOpenInitialApproval((current) => !current)}
                    disabled={!canCreateApproval || !openCareFile}
                    label={
                      !openCareFile
                        ? "يتطلب فتح ملف علاجي"
                        : canCreateApproval
                          ? "إضافة اعتماد أولي"
                          : "ليس لديك صلاحية إضافة اعتماد"
                    }
                  />
                }
              >
                {openInitialApproval ? (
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
                        onChange={(event) =>
                          updateState(setApprovalForm, "dayLimit", event.target.value)
                        }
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
                          placeholder="مثال: فحوصات، أشعة، أدوية"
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
                  </div>
                ) : (
                  <SectionHint text="يمكن إضافة الاعتماد لاحقًا من نفس ملف المريض إذا لم يكن جاهزًا الآن." />
                )}
              </FormSection>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex flex-col gap-4 rounded-[1.75rem] border border-white/10 bg-slate-950/50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-400 sm:max-w-md">
              {activeStep === 3
                ? "بعد الحفظ سيتم إنشاء ملف المريض مباشرة مع الحالات والاعتمادات المفعلة."
                : "يرجى تعبئة الحقول المطلوبة والانتقال بين الخطوات لإكمال الملف."}
            </div>

            <div className="flex items-center gap-3 justify-end">
              {activeStep > 1 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10 active:scale-98"
                >
                  السابق
                </button>
              )}

              {activeStep < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center justify-center rounded-2xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 active:scale-98 shadow-[0_0_20px_rgba(34,211,238,0.25)]"
                >
                  التالي
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center rounded-2xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60 active:scale-98 shadow-[0_0_25px_rgba(34,211,238,0.3)]"
                >
                  {saving ? "جارٍ إنشاء الملف الطبي..." : "حفظ الملف الطبي"}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </ProtectedPage>
  );
}

function FormSection({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-white/10 bg-[#07111f]/90 p-6 shadow-[0_18px_48px_rgba(15,23,42,0.3)]">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-xl font-black text-white">{title}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-400">{description}</p>
        </div>
        {aside}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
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

function SectionHint({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-slate-900/40 px-4 py-5 text-sm text-slate-400">
      {text}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`inline-flex items-center gap-3 rounded-full border px-4 py-2 text-sm font-bold transition ${
        checked
          ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-200"
          : "border-white/10 bg-white/5 text-slate-300"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${checked ? "bg-cyan-300" : "bg-slate-500"}`} />
      {label}
    </button>
  );
}

function PatientAvatarPreview({
  name,
  photoPreview,
}: {
  name: string;
  photoPreview?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "م";

  if (photoPreview) {
    return <img src={photoPreview} alt={name} className="h-24 w-24 rounded-[1.75rem] object-cover ring-1 ring-white/10" />;
  }

  return (
    <div className="grid h-24 w-24 place-items-center rounded-[1.75rem] bg-[linear-gradient(135deg,#22d3ee,#0f172a)] text-3xl font-black text-slate-950">
      {initial}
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

function handlePhotoSelection({
  setFile,
  setPreview,
  setError,
  maxSizeBytes,
  currentPreview,
}: {
  setFile: (file: File | null) => void;
  setPreview: (value: string) => void;
  setError: (value: string) => void;
  maxSizeBytes: number;
  currentPreview: string;
}) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (currentPreview.startsWith("blob:")) {
      URL.revokeObjectURL(currentPreview);
    }

    setError("");

    if (!file) {
      setFile(null);
      setPreview("");
      return;
    }

    if (file.size > maxSizeBytes) {
      setFile(null);
      setPreview("");
      event.target.value = "";
      setError("حجم الصورة كبير جدًا، اختر صورة أصغر.");
      return;
    }

    setFile(file);
    setPreview(URL.createObjectURL(file));
  };
}

async function uploadPatientPhoto(patientId: number, patientName: string, file: File) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("module", "patients");
  formData.set("entityType", "patient");
  formData.set("entityId", String(patientId));
  formData.set("entityName", patientName);
  formData.set("category", "patient_photo");
  formData.set("isPrimary", "true");

  const response = await fetch("/api/attachments/upload", {
    method: "POST",
    body: formData,
  });
  const payload = await readResponseBody<{ data?: { id: number } }>(response);
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر رفع صورة المريض.");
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

  const payload = await readResponseBody<{ data?: ReferenceOptionRecord[] }>(response);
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
    String(metadata.phone ?? metadata.hospital ?? "").trim(),
  ].filter(Boolean);

  return parts.join(" - ");
}

async function postJson<T>(url: string, body: Record<string, unknown>) {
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

async function readResponseBody<T>(response: Response) {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("application/json")) {
    return (await response.json()) as T & ApiEnvelope;
  }

  const text = await response.text();
  const trimmedText = text.trim();

  if (response.status === 413 || trimmedText.toLowerCase().includes("request entity too large")) {
    return {
      error: "حجم الصورة كبير جدًا، اختر صورة أصغر.",
    } as T & ApiEnvelope;
  }

  return {
    message: trimmedText || `Request failed with status ${response.status}`,
  } as T & ApiEnvelope;
}

const inputClassName =
  "w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/70 focus:ring-1 focus:ring-cyan-300/60";
