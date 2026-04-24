"use client";

import ImageUploadField from "@/components/shared/image-upload-field";
import { ACCOUNT_STATUSES, APP_SECTIONS, EMPLOYMENT_STATUSES, USER_ROLES } from "@/types/auth";
import type { EmployeeFormValues } from "@/types/employee";

interface EmployeeFormProps {
  form: EmployeeFormValues;
  editingId: number | null;
  isSubmitting?: boolean;
  readOnly?: boolean;
  onChange: (field: keyof EmployeeFormValues, value: string) => void;
  onSave: () => void;
  onReset: () => void;
}

export default function EmployeeForm({
  form,
  editingId,
  isSubmitting = false,
  readOnly = false,
  onChange,
  onSave,
  onReset,
}: EmployeeFormProps) {
  const disabled = readOnly || isSubmitting;
  const permissionSections = APP_SECTIONS.filter((section) => section !== "dashboard");

  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-bold text-[var(--accent)]">ملف الموظف</p>
          <h2 className="text-2xl font-black">
            {editingId ? "تعديل بيانات الموظف" : "إضافة موظف وحساب جديد"}
          </h2>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text-muted)]">
          {readOnly
            ? "هذه الواجهة للعرض فقط حسب الصلاحيات الحالية."
            : "يبدأ الحساب جديدًا ثم يمر عبر التحقق والاعتماد قبل التفعيل الكامل."}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <ImageUploadField
          label="صورة الموظف"
          value={form.profileImageUrl}
          helper="صورة تعريفية للحساب الإداري تظهر في الجدول وملف الموظف."
          onChange={(value) => onChange("profileImageUrl", value)}
        />

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="الاسم الكامل">
            <input value={form.name} onChange={(e) => onChange("name", e.target.value)} className={fieldClass} disabled={disabled} />
          </Field>
          <Field label="اسم المستخدم">
            <input
              value={form.username}
              onChange={(e) => onChange("username", e.target.value)}
              disabled={editingId !== null || disabled}
              className={fieldClass}
            />
          </Field>
          <Field label={editingId ? "تغيير كلمة المرور" : "كلمة المرور الأولية"}>
            <input
              type="password"
              value={form.password}
              onChange={(e) => onChange("password", e.target.value)}
              placeholder={editingId ? "اتركها فارغة إذا لم ترد تغييرها" : "مطلوبة"}
              className={fieldClass}
              disabled={disabled}
            />
          </Field>
          <Field label="رقم الجوال">
            <input value={form.phone} onChange={(e) => onChange("phone", e.target.value)} className={fieldClass} disabled={disabled} />
          </Field>
          <Field label="البريد الإلكتروني">
            <input value={form.email} onChange={(e) => onChange("email", e.target.value)} className={fieldClass} disabled={disabled} />
          </Field>
          <Field label="الدور الوظيفي">
            <select value={form.role} onChange={(e) => onChange("role", e.target.value)} className={fieldClass} disabled={disabled}>
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </Field>
          <Field label="العمل / الوظيفة">
            <input
              value={form.jobTitle}
              onChange={(e) => onChange("jobTitle", e.target.value)}
              placeholder="مثال: منسق ميداني"
              className={fieldClass}
              disabled={disabled}
            />
          </Field>
          <Field label="الفرع / المحافظة">
            <input value={form.branch} onChange={(e) => onChange("branch", e.target.value)} className={fieldClass} disabled={disabled} />
          </Field>
          <Field label="القسم">
            <input value={form.department} onChange={(e) => onChange("department", e.target.value)} className={fieldClass} disabled={disabled} />
          </Field>
          <Field label="الحالة الوظيفية">
            <select value={form.employmentStatus} onChange={(e) => onChange("employmentStatus", e.target.value)} className={fieldClass} disabled={disabled}>
              {EMPLOYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
          <Field label="حالة الحساب">
            <select value={form.accountStatus} onChange={(e) => onChange("accountStatus", e.target.value)} className={fieldClass} disabled={disabled}>
              {ACCOUNT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ملاحظات عامة" className="md:col-span-2">
            <textarea
              value={form.notes}
              onChange={(e) => onChange("notes", e.target.value)}
              className={`${fieldClass} min-h-24`}
              placeholder="معلومات إدارية أو تشغيلية عن الموظف"
              disabled={disabled}
            />
          </Field>
          <Field label="ملاحظات الاعتماد / سبب الرفض" className="md:col-span-2">
            <textarea
              value={form.approvalNotes}
              onChange={(e) => onChange("approvalNotes", e.target.value)}
              className={`${fieldClass} min-h-28`}
              placeholder="تظهر عند تعليق الحساب أو رفضه أو انتظار مراجعته"
              disabled={disabled}
            />
          </Field>
          <div className="md:col-span-2 rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <p className="text-sm font-black">الوحدات التي يمكن تخصيصها لهذا الموظف</p>
            <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
              الصلاحيات الافتراضية تستمد من الدور، ويمكن لمدير النظام تعديلها يدويًا لكل موظف من وحدة إدارة الموظفين.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {permissionSections.map((section) => (
                <div
                  key={section}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-sm text-[var(--text-muted)]"
                >
                  {section}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onSave}
          disabled={disabled}
          className="accent-button rounded-2xl px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          {readOnly ? "عرض فقط" : isSubmitting ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة الموظف"}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={disabled}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black disabled:cursor-not-allowed disabled:opacity-60"
        >
          {editingId ? "إلغاء التعديل" : "تفريغ النموذج"}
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
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 disabled:cursor-not-allowed disabled:opacity-60";
