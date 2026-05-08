"use client";

import { useMemo, useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { useHospitalServicesData } from "@/hooks/use-system-data";
import { formatCurrency } from "@/lib/cases";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { HospitalServiceFormValues, HospitalServiceRecord } from "@/types/hospital-service";

const emptyForm: HospitalServiceFormValues = {
  name: "",
  department: "",
  basePrice: "",
  allowDiscount: true,
  discountPercent: "30",
  isActive: true,
};

export default function HospitalServicesPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { records, isReady, createRecord, updateRecord, deleteRecord } = useHospitalServicesData();
  const [form, setForm] = useState<HospitalServiceFormValues>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<HospitalServiceRecord | null>(null);

  const canCreateServices = !!user && canUserPerform(user, "hospitalServices", "create");
  const canEditServices = !!user && canUserPerform(user, "hospitalServices", "update");
  const canDeleteServices = !!user && canUserPerform(user, "hospitalServices", "delete");
  const readOnly = !canCreateServices && !canEditServices;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter((item) => `${item.name} ${item.department}`.toLowerCase().includes(query));
  }, [records, search]);

  const totals = {
    active: records.filter((item) => item.isActive).length,
    discounted: records.filter((item) => item.allowDiscount).length,
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSave = async () => {
    if ((!editingId && !canCreateServices) || (editingId !== null && !canEditServices)) {
      toast.error("لا تملك صلاحية التعديل", "تعديل أسعار الخدمات متاح لمدير النظام فقط.");
      return;
    }

    if (!form.name.trim() || !form.department.trim() || !form.basePrice) {
      toast.error("بيانات الخدمة ناقصة", "أدخل اسم الخدمة والقسم والسعر الأساسي قبل الحفظ.");
      return;
    }

    setIsSubmitting(true);
    const payload = {
      name: form.name.trim(),
      department: form.department.trim(),
      basePrice: Number(form.basePrice),
      allowDiscount: form.allowDiscount,
      discountPercent: Number(form.discountPercent || 30),
      isActive: form.isActive,
    };

    try {
      if (editingId !== null) {
        const current = records.find((item) => item.id === editingId);
        if (!current) {
          throw new Error("تعذر العثور على الخدمة المطلوبة للتعديل.");
        }

        await updateRecord(editingId, {
          ...current,
          ...payload,
          discountedPrice: payload.allowDiscount
            ? payload.basePrice - payload.basePrice * (payload.discountPercent / 100)
            : payload.basePrice,
        });
        toast.success("تم تحديث الخدمة", `تم تحديث ${payload.name} بنجاح.`);
      } else {
        await createRecord({
          ...payload,
          discountedPrice: payload.allowDiscount
            ? payload.basePrice - payload.basePrice * (payload.discountPercent / 100)
            : payload.basePrice,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        toast.success("تمت إضافة الخدمة", `تم حفظ ${payload.name} في تسعير المستشفى.`);
      }
      resetForm();
    } catch (error) {
      toast.error("تعذر حفظ الخدمة", error instanceof Error ? error.message : "حدث خطأ أثناء حفظ الخدمة.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (record: HospitalServiceRecord) => {
    if (!canEditServices) return;
    setEditingId(record.id);
    setForm({
      name: record.name,
      department: record.department,
      basePrice: String(record.basePrice),
      allowDiscount: record.allowDiscount,
      discountPercent: String(record.discountPercent),
      isActive: record.isActive,
    });
  };

  const requestDelete = (record: HospitalServiceRecord) => {
    setPendingDeleteRecord(record);
  };

  const handleDelete = async () => {
    if (!pendingDeleteRecord) return;
    const record = pendingDeleteRecord;
    if (!canDeleteServices) {
      toast.error("لا تملك صلاحية الحذف", "حذف الخدمات متاح لمدير النظام أو المخول فقط.");
      return;
    }

    try {
      await deleteRecord(record.id);
      setPendingDeleteRecord(null);
      toast.success("تم حذف الخدمة", `تم حذف ${record.name}.`);
      if (editingId === record.id) resetForm();
    } catch (error) {
      toast.error("فشل حذف الخدمة", error instanceof Error ? error.message : "حدث خطأ أثناء حذف الخدمة.");
    }
  };

  return (
    <ProtectedPage section="hospitalServices">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6">
          <p className="text-sm font-bold text-[var(--accent-strong)]">تسعير خدمات المستشفى</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">هيئة المستشفى الجمهوري بحجة والخصم التلقائي</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            الوحدة مخصصة لإدارة الخدمات الداخلية للمستشفى الجمهوري بحجة. مدير النظام فقط يعدل الأسعار،
            بينما يستطيع مالك النظام وبقية الأدوار الاطلاع على السعر قبل الخصم وبعده وفق الصلاحيات.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <StatCard title="إجمالي الخدمات" value={records.length.toString()} />
          <StatCard title="الخدمات النشطة" value={totals.active.toString()} />
          <StatCard title="خدمات عليها خصم" value={totals.discounted.toString()} />
        </div>

        {!isReady ? <LoadingBlock label="جارٍ تحميل خدمات المستشفى..." /> : null}

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">{editingId ? "تعديل خدمة داخلية" : "إضافة خدمة داخلية"}</h2>
            {readOnly ? (
              <div className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100/90">
                هذه الوحدة للعرض فقط. مدير النظام فقط يستطيع تعديل الأسعار أو إنشاء الخدمات.
              </div>
            ) : null}
            <div className="mt-6 grid gap-4">
              <Field label="اسم الخدمة">
                <input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="القسم">
                <input value={form.department} onChange={(e) => setForm((c) => ({ ...c, department: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="السعر الأساسي">
                <input type="number" value={form.basePrice} onChange={(e) => setForm((c) => ({ ...c, basePrice: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="نسبة الخصم">
                <input
                  type="number"
                  value={form.discountPercent}
                  onChange={(e) => setForm((c) => ({ ...c, discountPercent: e.target.value }))}
                  className={fieldClass}
                  disabled={!form.allowDiscount || readOnly}
                />
              </Field>
              <label className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
                <input type="checkbox" checked={form.allowDiscount} onChange={(e) => setForm((c) => ({ ...c, allowDiscount: e.target.checked }))} disabled={readOnly} />
                <span>تطبيق الخصم الافتراضي</span>
              </label>
              <label className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((c) => ({ ...c, isActive: e.target.checked }))} disabled={readOnly} />
                <span>الخدمة نشطة</span>
              </label>
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={handleSave} disabled={isSubmitting || readOnly} className="accent-button rounded-2xl px-5 py-3 font-black disabled:opacity-60">
                {editingId ? "حفظ التعديل" : "إضافة الخدمة"}
              </button>
              <button type="button" onClick={resetForm} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black">
                إلغاء
              </button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-black">جدول الخدمات</h2>
              </div>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث باسم الخدمة أو القسم" className={`${fieldClass} lg:max-w-sm`} />
            </div>
            {filtered.length === 0 ? (
              <div className="mt-6">
                <EmptyState title="لا توجد خدمات" description="أضف خدمة داخلية جديدة أو غيّر البحث." />
              </div>
            ) : (
              <div className="table-shell mt-6">
                <table className="w-full min-w-[980px] text-right">
                  <thead>
                    <tr>
                      {["الخدمة", "القسم", "قبل الخصم", "الخصم", "بعد الخصم", "الحالة", "إجراء"].map((head) => (
                        <th key={head} className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]">
                          {head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => (
                      <tr key={item.id}>
                        <td className="border-b border-[var(--border-color)] px-4 py-4 font-bold">{item.name}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{item.department}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.basePrice)}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{item.allowDiscount ? `${item.discountPercent}%` : "بدون خصم"}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.discountedPrice)}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-500/15 text-[var(--muted)]"}`}>
                            {item.isActive ? "نشطة" : "غير نشطة"}
                          </span>
                        </td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {canEditServices ? (
                              <button type="button" onClick={() => handleEdit(item)} className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300">
                                تعديل
                              </button>
                            ) : null}
                            {canDeleteServices ? (
                              <button type="button" onClick={() => requestDelete(item)} className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300">
                                حذف
                              </button>
                            ) : null}
                            {!canEditServices && !canDeleteServices ? (
                              <span className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs text-[var(--text-muted)]">
                                عرض فقط
                              </span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
        <ConfirmDialog
          open={pendingDeleteRecord !== null}
          title="تأكيد حذف الخدمة"
          description={pendingDeleteRecord ? `سيتم حذف الخدمة ${pendingDeleteRecord.name} من جدول التسعير الحالي.` : ""}
          confirmLabel="حذف"
          cancelLabel="إلغاء"
          tone="danger"
          onCancel={() => setPendingDeleteRecord(null)}
          onConfirm={() => void handleDelete()}
        />
    </ProtectedPage>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 disabled:cursor-not-allowed disabled:opacity-60";

