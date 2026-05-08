"use client";

import { useEffect, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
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
    name: "",
    category: "Medical",
    defaultPrice: "",
    providerType: "hospital",
  });
  const [submitting, setSubmitting] = useState(false);

  const canCreateService = !!user && canUserPerform(user, "hospitalServices", "create");

  const fetchServices = async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (filterCategory) params.append("category", filterCategory);
      if (filterProvider) params.append("providerType", filterProvider);

      const res = await fetch(`/api/services?${params.toString()}`);
      const data = (await res.json()) as { data?: ServiceRecord[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "تعذر تحميل الخدمات.");
      }

      setServices(data.data ?? []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل الخدمات.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchServices();
  }, [filterCategory, filterProvider]);

  const handleAddService = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "فشل إضافة الخدمة.");
      }

      toast.success("تمت إضافة الخدمة");
      setShowAddModal(false);
      setForm({
        name: "",
        category: "Medical",
        defaultPrice: "",
        providerType: "hospital",
      });
      await fetchServices();
    } catch (submitError) {
      toast.error(
        "فشل الإضافة",
        submitError instanceof Error ? submitError.message : "تعذر إضافة الخدمة.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="hospitalServices">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">تعريف الخدمات الطبية</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">تعريف الخدمات الطبية والأسعار</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                هذه الصفحة مخصصة فقط لتعريف الخدمات الطبية، تصنيفها، سعرها الافتراضي، ومقدم
                الخدمة. إضافة الخدمة للمريض تتم من داخل ملف المريض نفسه.
              </p>
            </div>

            {canCreateService ? (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-black text-slate-950"
              >
                إضافة خدمة
              </button>
            ) : null}
          </div>
        </section>

        <section className="glass-panel p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)} className={fieldClass}>
              <option value="">كل التصنيفات</option>
              <option value="Medication">أدوية</option>
              <option value="Lab">فحوصات</option>
              <option value="Radiology">أشعة</option>
              <option value="Medical">خدمات طبية</option>
              <option value="Surgery">عمليات</option>
            </select>
            <select value={filterProvider} onChange={(event) => setFilterProvider(event.target.value)} className={fieldClass}>
              <option value="">كل مقدمي الخدمة</option>
              <option value="pharmacy">صيدلية</option>
              <option value="lab">مختبر</option>
              <option value="hospital">مستشفى</option>
              <option value="external">خارجي</option>
            </select>
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل تعريف الخدمات..." /> : null}
          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6">
              {services.length === 0 ? (
                <EmptyState title="لا توجد خدمات مطابقة" description="غيّر الفلاتر أو أضف خدمة جديدة." />
              ) : (
                <div className="table-shell">
                  <table className="w-full min-w-[760px] text-right">
                    <thead>
                      <tr>
                        {["الخدمة", "التصنيف", "مقدم الخدمة", "السعر الافتراضي"].map((head) => (
                          <th
                            key={head}
                            className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold text-[var(--muted)]"
                          >
                            {head}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((service) => (
                        <tr key={service.id}>
                          <td className="border-b border-[var(--border-color)] px-4 py-4 font-black">{service.name}</td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">{service.category}</td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">{service.providerType}</td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">{service.defaultPrice} ريال</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>

      {showAddModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-6">
            <h2 className="text-2xl font-black">إضافة خدمة جديدة</h2>
            <form onSubmit={handleAddService} className="mt-5 space-y-4">
              <input
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="اسم الخدمة"
                className={fieldClass}
              />
              <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={fieldClass}>
                <option value="Medication">أدوية</option>
                <option value="Lab">فحوصات</option>
                <option value="Radiology">أشعة</option>
                <option value="Medical">خدمات طبية</option>
                <option value="Surgery">عمليات</option>
              </select>
              <select value={form.providerType} onChange={(event) => setForm({ ...form, providerType: event.target.value })} className={fieldClass}>
                <option value="pharmacy">صيدلية</option>
                <option value="lab">مختبر</option>
                <option value="hospital">مستشفى</option>
                <option value="external">خارجي</option>
              </select>
              <input
                type="number"
                value={form.defaultPrice}
                onChange={(event) => setForm({ ...form, defaultPrice: event.target.value })}
                placeholder="السعر الافتراضي"
                className={fieldClass}
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-black"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-black text-slate-950 disabled:opacity-60"
                >
                  {submitting ? "جارٍ الحفظ..." : "حفظ الخدمة"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </ProtectedPage>
  );
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
