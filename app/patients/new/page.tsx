"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ProtectedPage from "@/components/layout/protected-page";

export default function NewPatientPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    age: "",
    gender: "ط°ظƒط±",
    city: "",
    companionName: "",
    companionPhone: "",
    notes: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName) {
      setError("ط§ظ„ط§ط³ظ… ط§ظ„ظƒط§ظ…ظ„ ظ…ط·ظ„ظˆط¨");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ظپط´ظ„ ظپظٹ ط­ظپط¸ ط§ظ„ظ…ط±ظٹط¶");

      router.push(`/patients/${data.data.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-white">ط¥ط¶ط§ظپط© ظ…ط±ظٹط¶ ط¬ط¯ظٹط¯</h1>
            <p className="mt-2 text-slate-400">ط³ط¬ظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط±ظٹط¶ ط§ظ„ط£ط³ط§ط³ظٹط© ظ„ظپطھط­ ظ…ظ„ظپ ط¹ظ„ط§ط¬ظٹ.</p>
          </div>
          <Link
            href="/patients"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 transition"
          >
            ط§ظ„ط¹ظˆط¯ط© ظ„ظ„ظ‚ط§ط¦ظ…ط©
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 rounded-[2rem] border border-white/10 bg-white/5 p-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ط§ط³ظ… ط§ظ„ظƒط§ظ…ظ„ *</label>
              <input
                required
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ط¹ظ…ط±</label>
              <input
                type="number"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white placeholder-slate-500 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ط¬ظ†ط³</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              >
                <option value="ط°ظƒط±">ط°ظƒط±</option>
                <option value="ط£ظ†ط«ظ‰">ط£ظ†ط«ظ‰</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ظ„ظ…ط¯ظٹظ†ط© / ط§ظ„ظ…ط­ط§ظپط¸ط©</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <hr className="border-white/5" />

          <h3 className="text-lg font-bold text-white">ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط±ط§ظپظ‚</h3>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط§ط³ظ… ط§ظ„ظ…ط±ط§ظپظ‚</label>
              <input
                type="text"
                value={form.companionName}
                onChange={(e) => setForm({ ...form, companionName: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">ط±ظ‚ظ… ظ‡ط§طھظپ ط§ظ„ظ…ط±ط§ظپظ‚</label>
              <input
                type="tel"
                value={form.companionPhone}
                onChange={(e) => setForm({ ...form, companionPhone: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <hr className="border-white/5" />

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-300">ظ…ظ„ط§ط­ط¸ط§طھ ط¥ط¶ط§ظپظٹط©</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            ></textarea>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-emerald-500 px-8 py-3 font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              {loading ? "ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸..." : "ط­ظپط¸ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط±ظٹط¶"}
            </button>
          </div>
        </form>
      </div>
    </ProtectedPage>
  );
}
