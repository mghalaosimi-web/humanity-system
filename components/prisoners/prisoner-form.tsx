import { APPROVAL_TYPES, HOSPITAL_OPTIONS } from "@/types/case";
import { PrisonerFormValues } from "@/types/prisoner";
import ImageUploadField from "@/components/shared/image-upload-field";

interface PrisonerFormProps {
  form: PrisonerFormValues;
  editingId: number | null;
  isSubmitting?: boolean;
  onChange: (field: keyof PrisonerFormValues, value: string | boolean) => void;
  onSave: () => void;
  onReset: () => void;
}

export default function PrisonerForm({
  form,
  editingId,
  isSubmitting = false,
  onChange,
  onSave,
  onReset,
}: PrisonerFormProps) {
  const isOpenApproval = form.approvedType === "اعتماد مفتوح";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSubmitting) {
      onSave();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--accent)]">ملف السجين</p>
          <h2 className="text-2xl font-black">
            {editingId ? "تعديل بيانات سجين" : "إضافة سجين خارج للعلاج"}
          </h2>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">
          الحقول المالية تُستخدم لحساب المتبقي والحالة المالية تلقائيًا.
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <ImageUploadField
            label="صورة السجين أو المستفيد"
            value={form.profileImageUrl}
            helper="ترتبط الصورة بملف السجين وتظهر في الجدول لتسهيل التحقق البصري السريع."
            onChange={(value) => onChange("profileImageUrl", value)}
          />
        </div>

        <Field label="اسم السجين">
          <input
            className={fieldClass}
            value={form.name}
            onChange={(event) => onChange("name", event.target.value)}
            placeholder="اسم السجين"
          />
        </Field>
        <Field label="رقم السجين إن وجد">
          <input
            className={fieldClass}
            value={form.prisonerNumber}
            onChange={(event) => onChange("prisonerNumber", event.target.value)}
            placeholder="مثال: P-1024"
          />
        </Field>
        <Field label="اسم السجن">
          <input
            className={fieldClass}
            value={form.prisonName}
            onChange={(event) => onChange("prisonName", event.target.value)}
            placeholder="اسم السجن"
          />
        </Field>
        <Field label="محافظة / مدينة السجن">
          <input
            className={fieldClass}
            value={form.prisonCity}
            onChange={(event) => onChange("prisonCity", event.target.value)}
            placeholder="المحافظة أو المدينة"
          />
        </Field>
        <Field label="الجهة المسؤولة">
          <input
            className={fieldClass}
            value={form.authority}
            onChange={(event) => onChange("authority", event.target.value)}
            placeholder="إدارة السجن / مصلحة السجون"
          />
        </Field>
        <Field label="سبب الخروج للعلاج">
          <input
            className={fieldClass}
            value={form.treatmentReason}
            onChange={(event) => onChange("treatmentReason", event.target.value)}
            placeholder="سبب الخروج أو الإحالة"
          />
        </Field>
        <Field label="المستشفى المعالج">
          <input
            list="prisoner-hospitals"
            className={fieldClass}
            value={form.hospital}
            onChange={(event) => onChange("hospital", event.target.value)}
            placeholder="المستشفى أو جهة التحويل"
          />
          <datalist id="prisoner-hospitals">
            {HOSPITAL_OPTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <Field label="نوع الاعتماد المالي">
          <select
            className={fieldClass}
            value={form.approvedType}
            onChange={(event) => onChange("approvedType", event.target.value)}
          >
            <option value="">اختر نوع الاعتماد</option>
            {APPROVAL_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="المبلغ المعتمد">
          <input
            type="number"
            className={fieldClass}
            disabled={isOpenApproval}
            value={isOpenApproval ? "" : form.approvedAmount}
            onChange={(event) => onChange("approvedAmount", event.target.value)}
            placeholder={isOpenApproval ? "اعتماد مفتوح" : "مثال: 100000"}
          />
        </Field>
        <Field label="المبلغ المستخدم">
          <input
            type="number"
            className={fieldClass}
            value={form.usedAmount}
            onChange={(event) => onChange("usedAmount", event.target.value)}
            placeholder="مثال: 25000"
          />
        </Field>
        <Field label="نوع الحالة الصحية / التشخيص" className="md:col-span-2">
          <textarea
            className={`${fieldClass} min-h-28`}
            value={form.diagnosis}
            onChange={(event) => onChange("diagnosis", event.target.value)}
            placeholder="التشخيص أو وصف الحالة الصحية"
          />
        </Field>
        <Field label="ملاحظات" className="md:col-span-2">
          <textarea
            className={`${fieldClass} min-h-28`}
            value={form.notes}
            onChange={(event) => onChange("notes", event.target.value)}
            placeholder="ملاحظات إدارية أو طبية أو مالية"
          />
        </Field>
      </div>

      <label className="mt-5 flex items-center gap-3 font-bold">
        <input
          type="checkbox"
          checked={form.referredToSanaa}
          onChange={(event) => onChange("referredToSanaa", event.target.checked)}
          className="h-4 w-4"
        />
        تم التحويل إلى صنعاء
      </label>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="accent-button rounded-2xl px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديل" : "إضافة السجين"}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={isSubmitting}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          {editingId ? "إلغاء التعديل" : "تفريغ النموذج"}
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
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 disabled:cursor-not-allowed disabled:opacity-60";
