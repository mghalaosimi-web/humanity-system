"use client";

import { useMemo, useState } from "react";
import { useToast } from "@/components/feedback/toast-provider";
import { createEmployeeAllowance } from "@/lib/api-client";
import { EMPLOYEE_ALLOWANCE_SOURCE_TYPES } from "@/lib/employee-allowances";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";

type EmployeeOption = {
  id: number;
  name: string;
  role?: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: (record: EmployeeAllowanceRecord) => void;
  employees: EmployeeOption[];
  fixedEmployeeId?: number;
  fixedEmployeeName?: string;
};

export default function EmployeeAllowanceModal({
  open,
  onClose,
  onSaved,
  employees,
  fixedEmployeeId,
  fixedEmployeeName,
}: Props) {
  const toast = useToast();
  const [employeeId, setEmployeeId] = useState(() => (fixedEmployeeId ? String(fixedEmployeeId) : ""));
  const [amount, setAmount] = useState("");
  const [receivedAt, setReceivedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [sourceType, setSourceType] = useState("manager");
  const [sourceName, setSourceName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedEmployee = useMemo(
    () => employees.find((employee) => employee.id === Number(employeeId)) ?? null,
    [employeeId, employees],
  );

  if (!open) {
    return null;
  }

  const handleSave = async () => {
    if (!employeeId) {
      toast.error("الموظف مطلوب", "اختر الموظف أولًا.");
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("المبلغ غير صالح", "أدخل مبلغًا موجبًا.");
      return;
    }

    setSaving(true);
    try {
      const record = await createEmployeeAllowance({
        employeeId: Number(employeeId),
        amount: numericAmount,
        receivedAt,
        sourceType,
        sourceName,
        notes,
      });
      onSaved(record);
      toast.success("تم تسجيل المبلغ", "تم حفظ استلام الموظف بنجاح.");
      onClose();
    } catch (error) {
      toast.error(
        "تعذر تسجيل المبلغ",
        error instanceof Error ? error.message : "حدث خطأ أثناء حفظ مبلغ الموظف.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(760px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">مبالغ الموظفين</p>
              <h2 className="mt-2 text-2xl font-black text-white">تسجيل مبلغ مستلم</h2>
            </div>
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إغلاق
            </button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">الموظف</span>
              {fixedEmployeeId ? (
                <div className={fieldClassName}>
                  {fixedEmployeeName || selectedEmployee?.name || `#${fixedEmployeeId}`}
                </div>
              ) : (
                <select
                  value={employeeId}
                  onChange={(event) => setEmployeeId(event.target.value)}
                  className={fieldClassName}
                >
                  <option value="">اختر الموظف</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name}{employee.role ? ` - ${employee.role}` : ""}
                    </option>
                  ))}
                </select>
              )}
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">المبلغ</span>
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                inputMode="decimal"
                className={fieldClassName}
                placeholder="أدخل المبلغ"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">تاريخ الاستلام</span>
              <input
                type="date"
                value={receivedAt}
                onChange={(event) => setReceivedAt(event.target.value)}
                className={fieldClassName}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">نوع المصدر</span>
              <select
                value={sourceType}
                onChange={(event) => setSourceType(event.target.value)}
                className={fieldClassName}
              >
                {EMPLOYEE_ALLOWANCE_SOURCE_TYPES.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">اسم المصدر / البيان</span>
              <input
                value={sourceName}
                onChange={(event) => setSourceName(event.target.value)}
                className={fieldClassName}
                placeholder="مثال: دعم مدير النظام"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-black text-[var(--muted)]">ملاحظات</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={`${fieldClassName} min-h-28`}
                placeholder="أضف أي توضيح إضافي إن وجد"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إلغاء
            </button>
            <button type="button" onClick={() => void handleSave()} disabled={saving} className={primaryButtonClassName}>
              {saving ? "جارٍ الحفظ..." : "حفظ المبلغ"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/50";

const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35 disabled:cursor-not-allowed disabled:opacity-60";
