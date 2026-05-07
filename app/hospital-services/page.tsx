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
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„طھط¹ط¯ظٹظ„", "طھط¹ط¯ظٹظ„ ط£ط³ط¹ط§ط± ط§ظ„ط®ط¯ظ…ط§طھ ظ…طھط§ط­ ظ„ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظپظ‚ط·.");
      return;
    }

    if (!form.name.trim() || !form.department.trim() || !form.basePrice) {
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ط®ط¯ظ…ط© ظ†ط§ظ‚طµط©", "ط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ط®ط¯ظ…ط© ظˆط§ظ„ظ‚ط³ظ… ظˆط§ظ„ط³ط¹ط± ط§ظ„ط£ط³ط§ط³ظٹ ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸.");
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
          throw new Error("طھط¹ط°ط± ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط§ظ„ط®ط¯ظ…ط© ط§ظ„ظ…ط·ظ„ظˆط¨ط© ظ„ظ„طھط¹ط¯ظٹظ„.");
        }

        await updateRecord(editingId, {
          ...current,
          ...payload,
          discountedPrice: payload.allowDiscount
            ? payload.basePrice - payload.basePrice * (payload.discountPercent / 100)
            : payload.basePrice,
        });
        toast.success("طھظ… طھط­ط¯ظٹط« ط§ظ„ط®ط¯ظ…ط©", `طھظ… طھط­ط¯ظٹط« ${payload.name} ط¨ظ†ط¬ط§ط­.`);
      } else {
        await createRecord({
          ...payload,
          discountedPrice: payload.allowDiscount
            ? payload.basePrice - payload.basePrice * (payload.discountPercent / 100)
            : payload.basePrice,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        toast.success("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ط®ط¯ظ…ط©", `طھظ… ط­ظپط¸ ${payload.name} ظپظٹ طھط³ط¹ظٹط± ط§ظ„ظ…ط³طھط´ظپظ‰.`);
      }
      resetForm();
    } catch (error) {
      toast.error("طھط¹ط°ط± ط­ظپط¸ ط§ظ„ط®ط¯ظ…ط©", error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط­ظپط¸ ط§ظ„ط®ط¯ظ…ط©.");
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
      toast.error("ليس لديك صلاحية الحذف", "حذف الخدمات متاح فقط للمستخدمين المسموح لهم بذلك.");
      return;
    }

    try {
      await deleteRecord(record.id);
      setPendingDeleteRecord(null);
      toast.success("تم حذف الخدمة", `تم حذف ${record.name}.`);
      if (editingId === record.id) resetForm();
    } catch (error) {
      toast.error("تعذر حذف الخدمة", error instanceof Error ? error.message : "حدث خطأ أثناء حذف الخدمة.");
    }
  };

  return (
    <ProtectedPage section="hospitalServices">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6">
          <p className="text-sm font-bold text-[var(--accent-strong)]">طھط³ط¹ظٹط± ط®ط¯ظ…ط§طھ ط§ظ„ظ…ط³طھط´ظپظ‰</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">ظ‡ظٹط¦ط© ط§ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ ط¨ط­ط¬ط© ظˆط§ظ„ط®طµظ… ط§ظ„طھظ„ظ‚ط§ط¦ظٹ</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            ط§ظ„ظˆط­ط¯ط© ظ…ط®طµطµط© ظ„ط¥ط¯ط§ط±ط© ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ط¯ط§ط®ظ„ظٹط© ظ„ظ„ظ…ط³طھط´ظپظ‰ ط§ظ„ط¬ظ…ظ‡ظˆط±ظٹ ط¨ط­ط¬ط©. ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظپظ‚ط· ظٹط¹ط¯ظ„ ط§ظ„ط£ط³ط¹ط§ط±طŒ
            ط¨ظٹظ†ظ…ط§ ظٹط³طھط·ظٹط¹ ظ…ط§ظ„ظƒ ط§ظ„ظ†ط¸ط§ظ… ظˆط¨ظ‚ظٹط© ط§ظ„ط£ط¯ظˆط§ط± ط§ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ ط§ظ„ط³ط¹ط± ظ‚ط¨ظ„ ط§ظ„ط®طµظ… ظˆط¨ط¹ط¯ظ‡ ظˆظپظ‚ ط§ظ„طµظ„ط§ط­ظٹط§طھ.
          </p>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <StatCard title="ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط®ط¯ظ…ط§طھ" value={records.length.toString()} />
          <StatCard title="ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ظ†ط´ط·ط©" value={totals.active.toString()} />
          <StatCard title="ط®ط¯ظ…ط§طھ ط¹ظ„ظٹظ‡ط§ ط®طµظ…" value={totals.discounted.toString()} />
        </div>

        {!isReady ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط®ط¯ظ…ط§طھ ط§ظ„ظ…ط³طھط´ظپظ‰..." /> : null}

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="glass-panel p-6">
            <h2 className="text-2xl font-black">{editingId ? "طھط¹ط¯ظٹظ„ ط®ط¯ظ…ط© ط¯ط§ط®ظ„ظٹط©" : "ط¥ط¶ط§ظپط© ط®ط¯ظ…ط© ط¯ط§ط®ظ„ظٹط©"}</h2>
            {readOnly ? (
              <div className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100/90">
                ظ‡ط°ظ‡ ط§ظ„ظˆط­ط¯ط© ظ„ظ„ط¹ط±ط¶ ظپظ‚ط·. ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظپظ‚ط· ظٹط³طھط·ظٹط¹ طھط¹ط¯ظٹظ„ ط§ظ„ط£ط³ط¹ط§ط± ط£ظˆ ط¥ظ†ط´ط§ط، ط§ظ„ط®ط¯ظ…ط§طھ.
              </div>
            ) : null}
            <div className="mt-6 grid gap-4">
              <Field label="ط§ط³ظ… ط§ظ„ط®ط¯ظ…ط©">
                <input value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="ط§ظ„ظ‚ط³ظ…">
                <input value={form.department} onChange={(e) => setForm((c) => ({ ...c, department: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="ط§ظ„ط³ط¹ط± ط§ظ„ط£ط³ط§ط³ظٹ">
                <input type="number" value={form.basePrice} onChange={(e) => setForm((c) => ({ ...c, basePrice: e.target.value }))} className={fieldClass} disabled={readOnly} />
              </Field>
              <Field label="ظ†ط³ط¨ط© ط§ظ„ط®طµظ…">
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
                <span>طھط·ط¨ظٹظ‚ ط§ظ„ط®طµظ… ط§ظ„ط§ظپطھط±ط§ط¶ظٹ</span>
              </label>
              <label className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((c) => ({ ...c, isActive: e.target.checked }))} disabled={readOnly} />
                <span>ط§ظ„ط®ط¯ظ…ط© ظ†ط´ط·ط©</span>
              </label>
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={handleSave} disabled={isSubmitting || readOnly} className="accent-button rounded-2xl px-5 py-3 font-black disabled:opacity-60">
                {editingId ? "ط­ظپط¸ ط§ظ„طھط¹ط¯ظٹظ„" : "ط¥ط¶ط§ظپط© ط§ظ„ط®ط¯ظ…ط©"}
              </button>
              <button type="button" onClick={resetForm} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] px-5 py-3 font-black">
                ط¥ظ„ط؛ط§ط،
              </button>
            </div>
          </section>

          <section className="glass-panel p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-black">ط¬ط¯ظˆظ„ ط§ظ„ط®ط¯ظ…ط§طھ</h2>
              </div>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ط§ط¨ط­ط« ط¨ط§ط³ظ… ط§ظ„ط®ط¯ظ…ط© ط£ظˆ ط§ظ„ظ‚ط³ظ…" className={`${fieldClass} lg:max-w-sm`} />
            </div>
            {filtered.length === 0 ? (
              <div className="mt-6">
                <EmptyState title="ظ„ط§ طھظˆط¬ط¯ ط®ط¯ظ…ط§طھ" description="ط£ط¶ظپ ط®ط¯ظ…ط© ط¯ط§ط®ظ„ظٹط© ط¬ط¯ظٹط¯ط© ط£ظˆ ط؛ظٹظ‘ط± ط§ظ„ط¨ط­ط«." />
              </div>
            ) : (
              <div className="table-shell mt-6">
                <table className="w-full min-w-[980px] text-right">
                  <thead>
                    <tr>
                      {["ط§ظ„ط®ط¯ظ…ط©", "ط§ظ„ظ‚ط³ظ…", "ظ‚ط¨ظ„ ط§ظ„ط®طµظ…", "ط§ظ„ط®طµظ…", "ط¨ط¹ط¯ ط§ظ„ط®طµظ…", "ط§ظ„ط­ط§ظ„ط©", "ط¥ط¬ط±ط§ط،"].map((head) => (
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
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{item.allowDiscount ? `${item.discountPercent}%` : "ط¨ط¯ظˆظ† ط®طµظ…"}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">{formatCurrency(item.discountedPrice)}</td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${item.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-500/15 text-[var(--muted)]"}`}>
                            {item.isActive ? "ظ†ط´ط·ط©" : "ط؛ظٹط± ظ†ط´ط·ط©"}
                          </span>
                        </td>
                        <td className="border-b border-[var(--border-color)] px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {canEditServices ? (
                              <button type="button" onClick={() => handleEdit(item)} className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300">
                                طھط¹ط¯ظٹظ„
                              </button>
                            ) : null}
                            {canDeleteServices ? (
                              <button type="button" onClick={() => requestDelete(item)} className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300">
                                ط­ط°ظپ
                              </button>
                            ) : null}
                            {!canEditServices && !canDeleteServices ? (
                              <span className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs text-[var(--text-muted)]">
                                ط¹ط±ط¶ ظپظ‚ط·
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
          description={pendingDeleteRecord ? `سيتم حذف خدمة ${pendingDeleteRecord.name} من جدول التسعير الحالي.` : ""}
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
