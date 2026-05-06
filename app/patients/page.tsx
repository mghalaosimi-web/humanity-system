"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ProtectedPage from "@/components/layout/protected-page";

export default function PatientsPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchPatients();
  }, [search]);

  const fetchPatients = async () => {
    try {
      const res = await fetch(`/api/patients?q=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data.data) {
        setPatients(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch patients", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedPage section="cases">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
              <p className="text-sm font-semibold text-emerald-300">ط¥ط¯ط§ط±ط© ط§ظ„ظ…ط±ط¶ظ‰</p>
              <h1 className="mt-2 text-3xl font-black text-white">ط³ط¬ظ„ ط§ظ„ظ…ط±ط¶ظ‰</h1>
              <p className="mt-3 max-w-4xl leading-8 text-slate-300">
                ط¥ط¯ط§ط±ط© ظ…ظ„ظپط§طھ ط§ظ„ظ…ط±ط¶ظ‰طŒ ط¹ط±ط¶ ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط¹ظ„ط§ط¬ظٹط©طŒ ظˆط¥ط¶ط§ظپط© ظ…ط±ط¶ظ‰ ط¬ط¯ط¯.
              </p>
            </div>
            <Link
              href="/patients/new"
              className="mt-4 sm:mt-0 inline-flex items-center justify-center rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-600 shadow-lg shadow-emerald-500/20"
            >
              + ط¥ط¶ط§ظپط© ظ…ط±ظٹط¶ ط¬ط¯ظٹط¯
            </Link>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
            <div className="mb-6">
              <label className="mb-2 block text-sm font-semibold text-slate-200">ط¨ط­ط« ط¹ظ† ظ…ط±ظٹط¶</label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ط§ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ..."
                className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50"
              />
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400">ط¬ط§ط±ظچ ط§ظ„طھط­ظ…ظٹظ„...</div>
            ) : patients.length === 0 ? (
              <div className="py-12 text-center text-slate-400">ظ„ط§ ظٹظˆط¬ط¯ ظ…ط±ط¶ظ‰ ظ…ط·ط§ط¨ظ‚ظٹظ† ظ„ظ„ط¨ط­ط«.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300 rtl:text-right">
                  <thead className="bg-slate-900/50 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-6 py-4 rounded-tr-2xl">ط§ط³ظ… ط§ظ„ظ…ط±ظٹط¶</th>
                      <th className="px-6 py-4">ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ</th>
                      <th className="px-6 py-4">ط§ظ„ظ…ط¯ظٹظ†ط©</th>
                      <th className="px-6 py-4">ط§ظ„ط¹ظ…ط±</th>
                      <th className="px-6 py-4 rounded-tl-2xl">ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 bg-slate-950/50">
                    {patients.map((patient) => (
                      <tr key={patient.id} className="transition hover:bg-white/5">
                        <td className="px-6 py-4 font-bold text-white">{patient.fullName}</td>
                        <td className="px-6 py-4">{patient.phone || "-"}</td>
                        <td className="px-6 py-4">{patient.city || "-"}</td>
                        <td className="px-6 py-4">{patient.age ? `${patient.age} ط³ظ†ط©` : "-"}</td>
                        <td className="px-6 py-4">
                          <Link
                            href={`/patients/${patient.id}`}
                            className="text-emerald-400 hover:text-emerald-300 font-medium"
                          >
                            ط¹ط±ط¶ ط§ظ„طھظپط§طµظٹظ„
                          </Link>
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
    </ProtectedPage>
  );
}
