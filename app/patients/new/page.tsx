"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProtectedPage from "@/components/layout/protected-page";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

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

export default function NewPatientPage() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const [patientForm, setPatientForm] = useState(defaultPatientForm);
  const [caseForm, setCaseForm] = useState(defaultCaseForm);
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm);
  const [openCareFile, setOpenCareFile] = useState(false);
  const [openInitialApproval, setOpenInitialApproval] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const canCreateCases = !!user && canUserPerform(user, "cases", "create");
  const canCreateApproval =
    !!user &&
    (canUserPerform(user, "finance", "create") || canUserPerform(user, "cases", "create"));

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!patientForm.fullName.trim()) {
      setError("اسم المريض مطلوب.");
      return;
    }

    if (openInitialApproval && !openCareFile) {
      setError("لا يمكن إضافة اعتماد أولي بدون فتح ملف علاجي أولًا.");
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

      let caseId: number | null = null;

      if (openCareFile && canCreateCases) {
        const createdCase = await postJson<{ data?: { id: number } }>("/api/patient-cases", {
          patientId,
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
        <div className="mb-6 flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-slate-950/60 p-6 shadow-[0_24px_80px_rgba(2,8,23,0.35)] lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-bold tracking-[0.22em] text-cyan-300/80">PATIENT INTAKE</p>
            <h1 className="mt-3 text-3xl font-black text-white md:text-4xl">استمارة الملف الطبي الموحد</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-400">
              أنشئ المريض، وافتح ملفه العلاجي، وأضف الاعتماد الأولي من نفس الاستمارة بدون تشتيت بين صفحات متعددة.
            </p>
          </div>
          <Link
            href="/patients"
            className="inline-flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
          >
            العودة إلى المرضى
          </Link>
        </div>

        {error ? (
          <div className="mb-5 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6">
          <FormSection
            title="بطاقة بيانات المريض"
            description="البيانات الأساسية التي سيعتمد عليها الملف الطبي للمريض داخل النظام."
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
                  onChange={(event) => updateState(setPatientForm, "companionName", event.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="هاتف المرافق">
                <input
                  value={patientForm.companionPhone}
                  onChange={(event) => updateState(setPatientForm, "companionPhone", event.target.value)}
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

          <FormSection
            title="فتح ملف علاجي مباشرة"
            description="اختياري. فعّل هذا القسم إذا كنت تريد إنشاء الحالة العلاجية فورًا بعد حفظ بيانات المريض."
            aside={
              <Toggle
                checked={openCareFile}
                onChange={() => setOpenCareFile((current) => !current)}
                disabled={!canCreateCases}
                label={canCreateCases ? "فتح الملف العلاجي" : "لا تملك صلاحية إنشاء حالة"}
              />
            }
          >
            {openCareFile ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field label="المرض / التشخيص">
                  <input
                    value={caseForm.disease}
                    onChange={(event) => updateState(setCaseForm, "disease", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="المستشفى">
                  <input
                    value={caseForm.hospital}
                    onChange={(event) => updateState(setCaseForm, "hospital", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="الطبيب">
                  <input
                    value={caseForm.doctor}
                    onChange={(event) => updateState(setCaseForm, "doctor", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="نوع الحالة">
                  <input
                    value={caseForm.caseType}
                    onChange={(event) => updateState(setCaseForm, "caseType", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="التكلفة التقديرية">
                  <input
                    type="number"
                    value={caseForm.estimatedCost}
                    onChange={(event) => updateState(setCaseForm, "estimatedCost", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
                <Field label="الداعم">
                  <input
                    value={caseForm.sponsor}
                    onChange={(event) => updateState(setCaseForm, "sponsor", event.target.value)}
                    className={inputClassName}
                  />
                </Field>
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
              <SectionHint text="يمكنك حفظ المريض أولًا ثم إنشاء الملف العلاجي لاحقًا من صفحة ملف المريض." />
            )}
          </FormSection>

          <FormSection
            title="إضافة اعتماد أولي"
            description="اختياري. إذا أضفت اعتمادًا هنا فسيتم ربطه تلقائيًا بالحالة التي تُنشأ في نفس العملية."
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
                      : "لا تملك صلاحية الاعتمادات"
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
              <SectionHint text="يمكن إضافة الاعتماد الأولي لاحقًا من نفس ملف المريض إذا لم يكن جاهزًا الآن." />
            )}
          </FormSection>

          <div className="flex flex-col gap-3 rounded-[1.75rem] border border-white/10 bg-slate-950/50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-400">
              بعد الحفظ سيتم فتح صفحة ملف المريض مباشرة، مع إنشاء الحالة والاعتماد تلقائيًا إذا تم تعبئة بياناتهما.
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center rounded-2xl bg-cyan-400 px-6 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
            >
              {saving ? "جارٍ إنشاء الملف الطبي..." : "حفظ الملف الطبي"}
            </button>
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
      <span
        className={`h-2.5 w-2.5 rounded-full ${checked ? "bg-cyan-300" : "bg-slate-500"}`}
      />
      {label}
    </button>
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

  const payload = (await response.json()) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new Error(payload.error || payload.message || "تعذر حفظ البيانات.");
  }

  return payload;
}

const inputClassName =
  "w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/70 focus:ring-1 focus:ring-cyan-300/60";
