import { MedicalSupplyFormValues, SUPPLY_TYPES } from "@/types/supply";

interface SupplyFormProps {
  form: MedicalSupplyFormValues;
  editingId: number | null;
  isSubmitting?: boolean;
  patientOptions: { name: string; source: "حالة" | "سجين" }[];
  onChange: (field: keyof MedicalSupplyFormValues, value: string) => void;
  onSave: () => void;
  onReset: () => void;
}

export default function SupplyForm({
  form,
  editingId,
  isSubmitting = false,
  patientOptions,
  onChange,
  onSave,
  onReset,
}: SupplyFormProps) {
  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--accent)]">
            مستلزم طبي
          </p>
          <h2 className="text-2xl font-black">
            {editingId ? "تعديل مستلزم" : "إضافة مستلزم طبي"}
          </h2>
        </div>
        <p className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">
          يدعم الأجهزة، الأدوات الجراحية، والعمليات.
        </p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Field label="اسم المريض">
          <input
            list="supply-patients"
            value={form.patientName}
            onChange={(event) => onChange("patientName", event.target.value)}
            placeholder="اختر من الحالات أو السجناء أو اكتب اسمًا"
            className={fieldClass}
          />
          <datalist id="supply-patients">
            {patientOptions.map((item) => (
              <option key={`${item.source}-${item.name}`} value={item.name} />
            ))}
          </datalist>
        </Field>
        <Field label="مصدر المريض">
          <select
            value={form.patientSource}
            onChange={(event) => onChange("patientSource", event.target.value)}
            className={fieldClass}
          >
            <option value="حالة">حالة</option>
            <option value="سجين">سجين</option>
            <option value="مباشر">مباشر</option>
          </select>
        </Field>
        <Field label="نوع المستلزم">
          <select
            value={form.supplyType}
            onChange={(event) => onChange("supplyType", event.target.value)}
            className={fieldClass}
          >
            <option value="">اختر النوع</option>
            {SUPPLY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="اسم المستلزم">
          <input
            value={form.supplyName}
            onChange={(event) => onChange("supplyName", event.target.value)}
            placeholder="جهاز أكسجين / مسمار تثبيت / عملية جراحية"
            className={fieldClass}
          />
        </Field>
        <Field label="السعر">
          <input
            type="number"
            value={form.price}
            onChange={(event) => onChange("price", event.target.value)}
            placeholder="مثال: 50000"
            className={fieldClass}
          />
        </Field>
        <Field label="ملاحظات" className="md:col-span-2">
          <textarea
            value={form.notes}
            onChange={(event) => onChange("notes", event.target.value)}
            placeholder="تفاصيل التوريد أو العملية أو الاستخدام"
            className={`${fieldClass} min-h-28`}
          />
        </Field>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onSave}
          disabled={isSubmitting}
          className="accent-button rounded-2xl px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديل" : "إضافة المستلزم"}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={isSubmitting}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          إلغاء
        </button>
      </div>
    </section>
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
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60";
