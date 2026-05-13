"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

type ServiceRecord = {
  id: number;
  name: string;
  category: string;
  defaultPrice: number;
  providerType: string;
};

export default function ServicesPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterProvider, setFilterProvider] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    name: "", category: "Medical", defaultPrice: "", providerType: "hospital",
  });
  const [submitting, setSubmitting] = useState(false);

  const canCreateService = !!user && canUserPerform(user, "hospitalServices", "create");

  const fetchServices = async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams();
      if (filterCategory) params.append("category", filterCategory);
      if (filterProvider) params.append("providerType", filterProvider);

      const res = await fetch(`/api/services?${params.toString()}`);
      const data = (await res.json()) as { data?: ServiceRecord[]; error?: string };
      if (!res.ok) throw new Error(data.error || "تعذر تحميل الخدمات.");
      setServices(data.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل الخدمات.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void fetchServices(); }, [filterCategory, filterProvider]);

  const handleAddService = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "فشل الإضافة.");
      toast.success("تمت إضافة الخدمة");
      setShowAddModal(false);
      setForm({ name: "", category: "Medical", defaultPrice: "", providerType: "hospital" });
      await fetchServices();
    } catch (err) {
      toast.error("فشل الإضافة", err instanceof Error ? err.message : "تعذر الإضافة.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="hospitalServices">
      <div className="page-shell space-y-3">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">الخدمات الطبية</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">تعريف الخدمات والأسعار الافتراضية.</p>
          </div>
          <div className="flex gap-2 shrink-0">
             {canCreateService && (
               <button onClick={() => setShowAddModal(true)} className="flex-1 lg:flex-none justify-center rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 shadow-[0_4px_12px_var(--accent-ring)] active:scale-95">إضافة خدمة</button>
             )}
          </div>
        </section>

        <section className="glass-panel p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={fieldClass}>
              <option value="">كل التصنيفات</option>
              <option value="Medication">أدوية</option>
              <option value="Lab">فحوصات</option>
              <option value="Radiology">أشعة</option>
              <option value="Medical">خدمات طبية</option>
              <option value="Surgery">عمليات</option>
            </select>
            <select value={filterProvider} onChange={(e) => setFilterProvider(e.target.value)} className={fieldClass}>
              <option value="">كل مقدمي الخدمة</option>
              <option value="pharmacy">صيدلية</option>
              <option value="lab">مختبر</option>
              <option value="hospital">مستشفى</option>
              <option value="external">خارجي</option>
            </select>
          </div>
        </section>

        {loading ? <LoadingBlock label="جارٍ التحميل..." /> : null}
        {error ? <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div> : null}

        {!loading && !error ? (
          <div className="space-y-3">
             {services.length === 0 ? (
                <EmptyState title="لا توجد خدمات مطابقة" description="" />
             ) : (
                <>
                  <div className="hidden lg:block glass-panel overflow-hidden">
                    <table className="w-full text-right text-sm">
                      <thead>
                        <tr>
                          {["الخدمة", "التصنيف", "مقدم الخدمة", "السعر الافتراضي"].map((h) => <th key={h} className="border-b border-[var(--border-color)] px-4 py-3 font-bold text-[var(--text-muted)]">{h}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {services.map((s) => (
                          <tr key={s.id} className="border-b border-[var(--border-color)]/50 hover:bg-[var(--surface-2)]">
                            <td className="px-4 py-3 font-black text-[var(--text-primary)]">{s.name}</td>
                            <td className="px-4 py-3 text-xs">{s.category}</td>
                            <td className="px-4 py-3 text-xs">{s.providerType}</td>
                            <td className="px-4 py-3 font-black text-[var(--accent-strong)]">{s.defaultPrice} ريال</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  <div className="grid gap-2 lg:hidden">
                    {services.map(s => (
                       <MobileListCard
                         key={s.id}
                         title={s.name}
                         subtitle={s.category}
                         meta={s.providerType}
                         statusBadge={<span className="text-[10px] font-black text-[var(--accent-strong)]">{s.defaultPrice} ريال</span>}
                       />
                    ))}
                  </div>
                </>
             )}
          </div>
        ) : null}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-5 shadow-2xl">
             <h2 className="text-xl font-black">إضافة خدمة</h2>
             <form onSubmit={handleAddService} className="mt-4 space-y-3">
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="اسم الخدمة" className={fieldClass} />
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldClass}>
                  <option value="Medication">أدوية</option>
                  <option value="Lab">فحوصات</option>
                  <option value="Radiology">أشعة</option>
                  <option value="Medical">خدمات طبية</option>
                  <option value="Surgery">عمليات</option>
                </select>
                <select value={form.providerType} onChange={(e) => setForm({ ...form, providerType: e.target.value })} className={fieldClass}>
                  <option value="pharmacy">صيدلية</option>
                  <option value="lab">مختبر</option>
                  <option value="hospital">مستشفى</option>
                  <option value="external">خارجي</option>
                </select>
                <input type="number" value={form.defaultPrice} onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })} placeholder="السعر" className={fieldClass} />
                <div className="flex justify-end gap-2 pt-2">
                   <button type="button" onClick={() => setShowAddModal(false)} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-xs font-black">إلغاء</button>
                   <button type="submit" disabled={submitting} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-60">{submitting ? "جاري..." : "حفظ"}</button>
                </div>
             </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}

const fieldClass = "w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-2.5 text-xs font-bold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
