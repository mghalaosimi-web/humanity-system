"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { useNotifications } from "@/hooks/use-notifications";
import { useCasesData, usePharmacyData, usePrisonersData } from "@/hooks/use-system-data";
import { fetchPatients } from "@/lib/api-client";
import type { PatientRecord } from "@/types/patient";

type SummaryCard = {
  title: string;
  value: string;
  hint: string;
  href: string;
  accent: string;
  icon: ReactNode;
};

const TEXT = {
  todaySummary: "ملخص اليوم",
  quickAccess: "الوصول السريع",
  latestPatients: "آخر المرضى",
  latestNotifications: "آخر الإشعارات",
  showAll: "عرض الكل",
  loading: "جاري تحميل البيانات...",
  patient: "مريض",
  year: "سنة",
  ageUnknown: "العمر غير محدد",
  noPatients: "لا توجد سجلات مرضى حديثة.",
  noNotifications: "لا توجد إشعارات حديثة.",
} as const;

export default function Home() {
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: pharmacy, isReady: pharmacyReady } = usePharmacyData();
  const { latestItems: notifications } = useNotifications();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientsReady, setPatientsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPatients = async () => {
      try {
        const rows = await fetchPatients();
        if (active) {
          setPatients(rows);
        }
      } catch {
        if (active) {
          setPatients([]);
        }
      } finally {
        if (active) {
          setPatientsReady(true);
        }
      }
    };

    void loadPatients();
    return () => {
      active = false;
    };
  }, []);

  const isReady = casesReady && prisonersReady && pharmacyReady && patientsReady;

  const totals = useMemo(() => {
    const totalExpenses = cases.reduce((sum, item) => sum + item.usedAmount, 0);
    const totalRevenue = cases.reduce((sum, item) => sum + item.approvedAmount, 0);

    return {
      patients: patients.length,
      prisoners: prisoners.length,
      activeCases: cases.length,
      expenses: totalExpenses,
      revenue: totalRevenue,
      treatmentFiles: pharmacy.length,
    };
  }, [cases, patients.length, pharmacy.length, prisoners.length]);

  const summaryCards: SummaryCard[] = [
    { title: "المرضى", value: String(totals.patients), hint: "سجل طبي", href: "/patients", accent: "text-cyan-300", icon: <PeopleIcon /> },
    { title: "السجناء", value: String(totals.prisoners), hint: "ملفات فعالة", href: "/prisoners", accent: "text-emerald-300", icon: <BarsIcon /> },
    { title: "الحالات", value: String(totals.activeCases), hint: "قيد المتابعة", href: "/patients", accent: "text-violet-300", icon: <FolderIcon /> },
    { title: "المصروفات", value: formatCompactNumber(totals.expenses), hint: "هذا الشهر", href: "/finance", accent: "text-rose-300", icon: <TrendDownIcon /> },
    { title: "الإيرادات", value: formatCompactNumber(totals.revenue), hint: "هذا الشهر", href: "/finance", accent: "text-sky-300", icon: <TrendUpIcon /> },
    { title: "الوصفات", value: String(totals.treatmentFiles), hint: "الصيدلية", href: "/patients/pharmacy", accent: "text-amber-200", icon: <PillIcon /> },
  ];

  const latestPatients = patients.slice(0, 5);
  const latestNotifications = notifications.slice(0, 3);

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell home-mobile-shell space-y-3">
        <section className="hero-panel">
          <div className="flex items-start justify-between gap-3">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[#F6D58A]">M.GH.AL ERP</p>
              <h2 className="mt-1 text-lg font-black">لوحة تشغيل إنسانية مضغوطة</h2>
              <p className="mt-1 text-[12px] leading-6 text-[var(--text-muted)]">نظرة سريعة على المرضى والصيدلية والمالية والإشعارات في تخطيط مخصص للهاتف.</p>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-[1rem] border border-cyan-400/20 bg-cyan-400/10 text-cyan-300 shadow-[0_0_24px_var(--accent-ring)]">
              <SparkIcon />
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <SectionHeader title={TEXT.todaySummary} />
          <div className="grid grid-cols-3 gap-2">
            {summaryCards.map((card) => (
              <Link key={card.title} href={card.href} className="glass-panel flex min-h-[7.7rem] flex-col justify-between p-3">
                <div className={`flex items-center justify-between ${card.accent}`}>
                  <span className="grid h-8 w-8 place-items-center rounded-[0.95rem] bg-white/[0.04]">{card.icon}</span>
                  <span className="text-[11px] font-bold text-[var(--text-soft)]">{card.title}</span>
                </div>
                <div className="text-right">
                  <p className="text-[1.45rem] font-black leading-none text-white">{card.value}</p>
                  <p className="mt-1 text-[10px] text-[var(--text-muted)]">{card.hint}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <SectionHeader title={TEXT.quickAccess} />
          <div className="grid grid-cols-5 gap-2">
            <QuickLink href="/patients" label="المرضى" accent="text-cyan-300" icon={<PeopleIcon />} />
            <QuickLink href="/finance" label="المالية" accent="text-sky-300" icon={<TrendUpIcon />} />
            <QuickLink href="/patients/pharmacy" label="الصيدلية" accent="text-amber-200" icon={<PillIcon />} />
            <QuickLink href="/prisoners" label="السجناء" accent="text-emerald-300" icon={<BarsIcon />} />
            <QuickLink href="/reports" label="التقارير" accent="text-violet-300" icon={<FileIcon />} />
          </div>
        </section>

        {!isReady ? <LoadingBlock label={TEXT.loading} /> : null}

        <section className="glass-panel overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-base font-black">{TEXT.latestPatients}</h2>
            <Link href="/patients" className="text-xs font-black text-[var(--accent)]">{TEXT.showAll}</Link>
          </div>
          <div className="divide-y divide-white/10">
            {latestPatients.length ? (
              latestPatients.map((patient) => {
                const currentCase = patient.cases?.[0];
                return (
                  <Link key={patient.id} href={`/patients/${patient.id}`} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,rgba(79,216,255,0.22),rgba(244,201,108,0.18))] text-sm font-black text-sky-50">
                      {getInitials(patient.fullName)}
                    </span>
                    <div className="min-w-0 flex-1 text-right">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={currentCase?.status} />
                        <p className="compact-clamp-1 text-sm font-black">{patient.fullName}</p>
                      </div>
                      <p className="compact-clamp-1 mt-1 text-[11px] text-[var(--text-muted)]">
                        {TEXT.patient} • {patient.age ? `${patient.age} ${TEXT.year}` : TEXT.ageUnknown} • {formatPatientTime(patient.createdAt)}
                      </p>
                    </div>
                    <span className="text-[var(--text-muted)]">‹</span>
                  </Link>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-sm text-[var(--text-muted)]">{TEXT.noPatients}</div>
            )}
          </div>
        </section>

        <section className="glass-panel overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-base font-black">{TEXT.latestNotifications}</h2>
            <Link href="/notifications" className="text-xs font-black text-[var(--accent)]">{TEXT.showAll}</Link>
          </div>
          <div className="space-y-2 px-3 py-3">
            {latestNotifications.length ? (
              latestNotifications.map((item) => (
                <Link key={item.id} href={item.href || "/notifications"} className="flex items-center gap-3 rounded-[1rem] border border-white/10 bg-white/[0.03] px-3 py-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-400/12 text-amber-200">
                    <BellIcon />
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <p className="compact-clamp-1 text-sm font-bold">{item.title}</p>
                    <p className="compact-clamp-1 mt-1 text-[11px] text-[var(--text-muted)]">{item.description}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[var(--text-muted)]">{formatNotificationTime(item.createdAt)}</span>
                </Link>
              ))
            ) : (
              <div className="px-4 py-6 text-center text-sm text-[var(--text-muted)]">{TEXT.noNotifications}</div>
            )}
          </div>
        </section>
      </div>
    </ProtectedPage>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <h2 className="px-1 text-[0.95rem] font-black">{title}</h2>;
}

function QuickLink({
  href,
  label,
  accent,
  icon,
}: {
  href: string;
  label: string;
  accent: string;
  icon: ReactNode;
}) {
  return (
    <Link href={href} className="glass-panel flex min-h-[5.8rem] flex-col items-center justify-center gap-2 px-2 py-3 text-center">
      <span className={`grid h-8 w-8 place-items-center rounded-[0.9rem] bg-white/[0.04] ${accent}`}>{icon}</span>
      <span className="compact-clamp-1 text-[11px] font-black">{label}</span>
    </Link>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const label = status || "تحت العلاج";
  const normalized = label.toLowerCase();

  let className = "bg-white/10 text-slate-200";
  if (normalized.includes("علاج")) className = "bg-emerald-500/12 text-emerald-300";
  if (normalized.includes("جديد")) className = "bg-amber-500/12 text-amber-300";
  if (normalized.includes("معلق")) className = "bg-white/10 text-slate-200";

  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${className}`}>{label}</span>;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "م";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
}

function formatNotificationTime(value: string) {
  return new Date(value).toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" });
}

function formatPatientTime(value: string) {
  return new Date(value).toLocaleDateString("ar-YE", { month: "2-digit", day: "2-digit" });
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value || 0);
}

function SparkIcon() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function BellIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 18a2.5 2.5 0 0 0 4 0" strokeLinecap="round" /></svg>;
}
function PeopleIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="8" cy="8" r="3" /><path d="M2.5 19a5.5 5.5 0 0 1 11 0" strokeLinecap="round" /><path d="M17 8a2.5 2.5 0 1 1 0 5" strokeLinecap="round" /><path d="M19 18a4.5 4.5 0 0 0-2.5-4" strokeLinecap="round" /></svg>;
}
function BarsIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M8 3v18" strokeLinecap="round" /><path d="M16 3v18" strokeLinecap="round" /><path d="M4 7h16M4 17h16" strokeLinecap="round" /></svg>;
}
function FolderIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M4 6h8l2 2h6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function TrendDownIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="m6 15 4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" /><path d="M19 18H5" strokeLinecap="round" /></svg>;
}
function TrendUpIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="m6 14 4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" /><path d="M19 18H5" strokeLinecap="round" /><path d="M18 7h2v2" strokeLinecap="round" /></svg>;
}
function PillIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M10.5 20.5l10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" /></svg>;
}
function FileIcon() {
  return <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" strokeLinecap="round" strokeLinejoin="round" /><path d="M14 3v6h6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
