"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { fetchPatients } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { PatientRecord } from "@/types/patient";

export default function PatientsPage() {
  const { user } = useCurrentUser();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;

    const timerId = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const nextPatients = await fetchPatients(search);
        if (!active) return;
        setPatients(nextPatients);
      } catch (fetchError) {
        if (!active) return;
        setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل المرضى.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timerId);
    };
  }, [search]);

  const canCreatePatient = !!user && canUserPerform(user, "patients", "create");

  const stats = useMemo(() => {
    const totalCases = patients.reduce((sum, patient) => sum + (patient.cases?.length ?? 0), 0);
    const patientsWithCompanion = patients.filter((patient) => patient.companionName).length;

    return {
      totalPatients: patients.length,
      totalCases,
      patientsWithCompanion,
    };
  }, [patients]);

  return (
    <ProtectedPage section="patients">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">وحدة المرضى</p>
              <h1 className="mt-3 text-3xl font-black md:text-5xl">سجل المرضى والحالات الطبية</h1>
              <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
                متابعة ملفات المرضى، الحالات المرتبطة بهم، بيانات المرافق، والانتقال إلى
                تفاصيل كل مريض دون خلط مع وحدة السجناء.
              </p>
            </div>

            {canCreatePatient ? (
              <Link
                href="/patients/new"
                className="inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-black text-slate-950 shadow-[0_18px_40px_var(--accent-ring)] transition hover:opacity-95"
              >
                إضافة مريض
              </Link>
            ) : null}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard title="إجمالي المرضى" value={stats.totalPatients} />
          <StatCard title="إجمالي الحالات" value={stats.totalCases} />
          <StatCard title="مرضى بمرافق" value={stats.patientsWithCompanion} />
        </section>

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black">البحث والمتابعة</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                ابحث بالاسم أو الهاتف، ثم افتح تفاصيل المريض والحالات المرتبطة به.
              </p>
            </div>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث باسم المريض أو رقم الهاتف"
              className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 lg:max-w-sm"
            />
          </div>

          {loading ? <LoadingBlock label="جارٍ تحميل المرضى..." /> : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="mt-6">
              {patients.length === 0 ? (
                <EmptyState
                  title="لا توجد نتائج"
                  description="لم يتم العثور على مرضى مطابقين للبحث الحالي."
                />
              ) : (
                <div className="table-shell">
                  <table className="w-full min-w-[900px] text-right">
                    <thead>
                      <tr>
                        {["الاسم", "الهاتف", "المدينة", "العمر", "الحالات", "الإجراء"].map((head) => (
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
                      {patients.map((patient) => (
                        <tr key={patient.id}>
                          <td className="border-b border-[var(--border-color)] px-4 py-4 font-black">
                            {patient.fullName}
                          </td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">
                            {patient.phone || "-"}
                          </td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">
                            {patient.city || "-"}
                          </td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">
                            {patient.age ? `${patient.age} سنة` : "-"}
                          </td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">
                            {patient.cases?.length ?? 0}
                          </td>
                          <td className="border-b border-[var(--border-color)] px-4 py-4">
                            <Link
                              href={`/patients/${patient.id}`}
                              className="rounded-xl border border-[var(--accent)]/30 px-3 py-2 text-xs font-black text-[var(--accent)] transition hover:bg-[var(--accent)]/10"
                            >
                              فتح التفاصيل
                            </Link>
                          </td>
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
    </ProtectedPage>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black">{value}</h2>
    </div>
  );
}
