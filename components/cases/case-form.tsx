"use client";

import ImageUploadField from "@/components/shared/image-upload-field";
import {
  APPROVAL_TYPES,
  BENEFICIARY_STATUSES,
  CASE_TYPES,
  HOSPITAL_OPTIONS,
  type CaseFormValues,
} from "@/types/case";

interface CaseFormProps {
  form: CaseFormValues;
  editingId: number | null;
  isSubmitting?: boolean;
  onChange: (field: keyof CaseFormValues, value: string | boolean) => void;
  onSave: () => void;
  onReset: () => void;
}

export default function CaseForm({
  form,
  editingId,
  isSubmitting = false,
  onChange,
  onSave,
  onReset,
}: CaseFormProps) {
  const isOpenApproval = form.approvedType === "اعتماد مفتوح";
  const isDailyApproval = form.approvedType === "اعتماد يومي";
  const isDeathState = form.beneficiaryStatus === "متوفى";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSubmitting) {
      onSave();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl shadow-slate-950/30">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-emerald-300">إدارة الحالة</p>
          <h2 className="text-2xl font-bold text-white">
            {editingId ? "تعديل بيانات الحالة" : "إضافة حالة جديدة"}
          </h2>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm text-slate-300">
          يتم لاحقًا احتساب الاعتمادات المتعددة والمصروفات والوفاة من صفحة التفاصيل.
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <ImageUploadField
            label="صورة المستفيد أو الحالة"
            value={form.profileImageUrl}
            helper="تظهر الصورة داخل الجدول وداخل ملف الحالة لتسهيل التعرف السريع."
            onChange={(value) => onChange("profileImageUrl", value)}
          />
        </div>

        <Field label="اسم الحالة">
          <input
            value={form.name}
            onChange={(event) => onChange("name", event.target.value)}
            placeholder="اسم المريض أو الحالة"
            className={fieldClassName}
          />
        </Field>

        <Field label="نوع الحالة">
          <select
            value={form.caseType}
            onChange={(event) => onChange("caseType", event.target.value)}
            className={fieldClassName}
          >
            <option value="">اختر النوع</option>
            {CASE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>

        <Field label="حالة المستفيد">
          <select
            value={form.beneficiaryStatus}
            onChange={(event) => onChange("beneficiaryStatus", event.target.value)}
            className={fieldClassName}
          >
            <option value="">اختر الحالة</option>
            {BENEFICIARY_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>

        <Field label="المستشفى">
          <input
            list="hospital-options"
            value={form.hospital}
            onChange={(event) => onChange("hospital", event.target.value)}
            placeholder="مثال: هيئة المستشفى الجمهوري بحجة"
            className={fieldClassName}
          />
          <datalist id="hospital-options">
            {HOSPITAL_OPTIONS.map((hospital) => (
              <option key={hospital} value={hospital} />
            ))}
          </datalist>
        </Field>

        <Field label="الفرع / المحافظة">
          <input
            value={form.branch}
            onChange={(event) => onChange("branch", event.target.value)}
            placeholder="المحافظة أو الفرع"
            className={fieldClassName}
          />
        </Field>

        <Field label="التشخيص" className="md:col-span-2">
          <input
            value={form.diagnosis}
            onChange={(event) => onChange("diagnosis", event.target.value)}
            placeholder="وصف الحالة المرضية أو الإنسانية"
            className={fieldClassName}
          />
        </Field>

        <Field label="نوع الاعتماد">
          <select
            value={form.approvedType}
            onChange={(event) => onChange("approvedType", event.target.value)}
            className={fieldClassName}
          >
            <option value="">اختر نوع الاعتماد</option>
            {APPROVAL_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>

        <Field label={isDailyApproval ? "المبلغ المبدئي لليوم" : "المبلغ المعتمد الحالي"}>
          <input
            type="number"
            value={isOpenApproval ? "" : form.approvedAmount}
            onChange={(event) => onChange("approvedAmount", event.target.value)}
            placeholder={isOpenApproval ? "الاعتماد مفتوح" : "مثال: 100000"}
            disabled={isOpenApproval}
            className={`${fieldClassName} disabled:cursor-not-allowed disabled:opacity-60`}
          />
        </Field>

        <Field label="المبلغ المستخدم الحالي">
          <input
            type="number"
            value={form.usedAmount}
            onChange={(event) => onChange("usedAmount", event.target.value)}
            placeholder="مثال: 25000"
            className={fieldClassName}
          />
        </Field>

        {isDeathState ? (
          <>
            <Field label="تاريخ الوفاة">
              <input
                type="date"
                value={form.deathDate}
                onChange={(event) => onChange("deathDate", event.target.value)}
                className={fieldClassName}
              />
            </Field>
            <Field label="ملاحظات الوفاة">
              <textarea
                value={form.deathNotes}
                onChange={(event) => onChange("deathNotes", event.target.value)}
                placeholder="سبب الوفاة أو ما بعد الوفاة"
                className={`${fieldClassName} min-h-28`}
              />
            </Field>
          </>
        ) : null}

        <Field label="ملاحظات" className="md:col-span-2">
          <textarea
            value={form.notes}
            onChange={(event) => onChange("notes", event.target.value)}
            placeholder="أي تفاصيل إضافية تخص الحالة أو الاعتماد أو التحويل"
            className={`${fieldClassName} min-h-32`}
          />
        </Field>
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
        <label className="flex items-center gap-3 text-sm font-semibold text-white">
          <input
            type="checkbox"
            checked={form.isPrisoner}
            onChange={(event) => onChange("isPrisoner", event.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-transparent"
          />
          هذه الحالة تخص سجينًا خارجًا للعلاج
        </label>

        {form.isPrisoner ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Field label="اسم السجن">
              <input
                value={form.prisonName}
                onChange={(event) => onChange("prisonName", event.target.value)}
                placeholder="اسم السجن"
                className={fieldClassName}
              />
            </Field>
            <Field label="مدينة السجن">
              <input
                value={form.prisonCity}
                onChange={(event) => onChange("prisonCity", event.target.value)}
                placeholder="المدينة"
                className={fieldClassName}
              />
            </Field>
            <Field label="الجهة المسؤولة">
              <input
                value={form.authority}
                onChange={(event) => onChange("authority", event.target.value)}
                placeholder="الجهة المشرفة"
                className={fieldClassName}
              />
            </Field>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-2xl bg-emerald-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديل" : "إضافة الحالة"}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={isSubmitting}
          className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 font-bold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {editingId ? "إلغاء التعديل" : "إعادة ضبط النموذج"}
        </button>
      </div>
    </form>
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
      <label className="mb-2 block text-sm font-semibold text-slate-200">{label}</label>
      {children}
    </div>
  );
}

const fieldClassName =
  "w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:bg-slate-950";
