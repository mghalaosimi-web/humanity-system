"use client";

import { useEffect, useState } from "react";
import ProtectedPage from "@/components/layout/protected-page";

export default function ServicesPage() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    fetchServices();
  }, [filterCategory, filterProvider]);

  const fetchServices = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterCategory) params.append("category", filterCategory);
      if (filterProvider) params.append("providerType", filterProvider);

      const res = await fetch(`/api/services?${params.toString()}`);
      const data = await res.json();
      if (data.data) {
        setServices(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch services", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setShowAddModal(false);
      fetchServices();
    } catch (err: any) {
      alert(err.message || "ظپط´ظ„ ظپظٹ ط¥ط¶ط§ظپط© ط§ظ„ط®ط¯ظ…ط©");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <p className="text-sm font-semibold text-emerald-300">ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ط·ط¨ظٹط©</p>
              <h1 className="mt-2 text-3xl font-black text-white">ط¯ظ„ظٹظ„ ط§ظ„ط®ط¯ظ…ط§طھ</h1>
              <p className="mt-3 max-w-4xl leading-8 text-slate-300">
                ط¥ط¯ط§ط±ط© ط¯ظ„ظٹظ„ ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ط·ط¨ظٹط© ظˆط§ظ„ط£ط¯ظˆظٹط© ظˆط§ظ„ظپط­ظˆطµط§طھ.
              </p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="mt-4 sm:mt-0 inline-flex items-center justify-center rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
            >
              + ط¥ط¶ط§ظپط© ط®ط¯ظ…ط© ط¬ط¯ظٹط¯ط©
            </button>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-200">ط§ظ„طھطµظ†ظٹظپ</label>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-emerald-400/50"
                >
                  <option value="">ط§ظ„ظƒظ„</option>
                  <option value="Medication">ط£ط¯ظˆظٹط© (Medication)</option>
                  <option value="Lab">ظپط­ظˆطµط§طھ (Lab)</option>
                  <option value="Radiology">ط£ط´ط¹ط© (Radiology)</option>
                  <option value="Medical">ط®ط¯ظ…ط§طھ ط·ط¨ظٹط© (Medical)</option>
                  <option value="Surgery">ط¹ظ…ظ„ظٹط§طھ (Surgery)</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-200">ظ…ط²ظˆط¯ ط§ظ„ط®ط¯ظ…ط©</label>
                <select
                  value={filterProvider}
                  onChange={(e) => setFilterProvider(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-emerald-400/50"
                >
                  <option value="">ط§ظ„ظƒظ„</option>
                  <option value="pharmacy">طµظٹط¯ظ„ظٹط© (Pharmacy)</option>
                  <option value="lab">ظ…ط®طھط¨ط± (Lab)</option>
                  <option value="hospital">ظ…ط³طھط´ظپظ‰ (Hospital)</option>
                  <option value="external">ط®ط§ط±ط¬ظٹ (External)</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400">ط¬ط§ط±ظچ ط§ظ„طھط­ظ…ظٹظ„...</div>
            ) : services.length === 0 ? (
              <div className="py-12 text-center text-slate-400">ظ„ط§ طھظˆط¬ط¯ ط®ط¯ظ…ط§طھ ظ…ط·ط§ط¨ظ‚ط© ظ„ظ„ط¨ط­ط«.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300 rtl:text-right">
                  <thead className="bg-slate-900/50 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-6 py-4 rounded-tr-2xl">ط§ط³ظ… ط§ظ„ط®ط¯ظ…ط©</th>
                      <th className="px-6 py-4">ط§ظ„طھطµظ†ظٹظپ</th>
                      <th className="px-6 py-4">ظ…ط²ظˆط¯ ط§ظ„ط®ط¯ظ…ط©</th>
                      <th className="px-6 py-4 rounded-tl-2xl">ط§ظ„ط³ط¹ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 bg-slate-950/50">
                    {services.map((service) => (
                      <tr key={service.id} className="transition hover:bg-white/5">
                        <td className="px-6 py-4 font-bold text-white">{service.name}</td>
                        <td className="px-6 py-4">
                          <span className="rounded-lg bg-slate-800 px-2 py-1 text-xs">{service.category}</span>
                        </td>
                        <td className="px-6 py-4">{service.providerType}</td>
                        <td className="px-6 py-4 font-semibold text-emerald-400">{service.defaultPrice} ط±ظٹط§ظ„</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6">ط¥ط¶ط§ظپط© ط®ط¯ظ…ط© ط¬ط¯ظٹط¯ط©</h2>
            <form onSubmit={handleAddService} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ط³ظ… ط§ظ„ط®ط¯ظ…ط©</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„طھطµظ†ظٹظپ</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="Medication">ط£ط¯ظˆظٹط©</option>
                  <option value="Lab">ظپط­ظˆطµط§طھ</option>
                  <option value="Radiology">ط£ط´ط¹ط©</option>
                  <option value="Medical">ط®ط¯ظ…ط§طھ ط·ط¨ظٹط©</option>
                  <option value="Surgery">ط¹ظ…ظ„ظٹط§طھ</option>
                  <option value="Emergency">ط·ظˆط§ط±ط¦</option>
                  <option value="Companion">ظ…ط±ط§ظپظ‚</option>
                  <option value="Administrative">ط¥ط¯ط§ط±ظٹط©</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ظ…ط²ظˆط¯ ط§ظ„ط®ط¯ظ…ط©</label>
                <select
                  value={form.providerType}
                  onChange={(e) => setForm({ ...form, providerType: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="pharmacy">طµظٹط¯ظ„ظٹط©</option>
                  <option value="lab">ظ…ط®طھط¨ط±</option>
                  <option value="hospital">ظ…ط³طھط´ظپظ‰</option>
                  <option value="external">ط®ط§ط±ط¬ظٹ</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-300">ط§ظ„ط³ط¹ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ</label>
                <input
                  type="number"
                  value={form.defaultPrice}
                  onChange={(e) => setForm({ ...form, defaultPrice: e.target.value })}
                  className="w-full rounded-xl bg-slate-800 p-3 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 font-medium text-slate-400 hover:text-white"
                >
                  ط¥ظ„ط؛ط§ط،
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-500 px-6 py-2 font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {submitting ? "ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸..." : "ط¥ط¶ط§ظپط© ط§ظ„ط®ط¯ظ…ط©"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
