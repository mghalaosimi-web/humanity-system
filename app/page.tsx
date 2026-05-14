"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { useNotifications } from "@/hooks/use-notifications";
import { fetchPatients } from "@/lib/api-client";
import { useCasesData, usePharmacyData, usePrisonersData } from "@/hooks/use-system-data";
import type { PatientRecord } from "@/types/patient";

type SummaryCard = {
  title: string;
  value: string;
  hint: string;
  href: string;
  accent: "orange" | "green" | "purple" | "red" | "blue" | "cyan";
  icon: "patients" | "prisoners" | "active" | "expenses" | "income" | "files";
};

const TEXT = {
  patientsAndCases: "\u0627\u0644\u0645\u0631\u0636\u0649\u0020\u0648\u0627\u0644\u062d\u0627\u0644\u0627\u062a",
  thisMonth: "\u0647\u0630\u0627\u0020\u0627\u0644\u0634\u0647\u0631",
  prisoners: "\u0627\u0644\u0633\u062c\u0646\u0627\u0621",
  totalRecords: "\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0633\u062c\u0644\u0627\u062a",
  activeFiles: "\u0627\u0644\u0645\u0644\u0641\u0627\u062a\u0020\u0627\u0644\u0646\u0634\u0637\u0629",
  underFollowUp: "\u0642\u064a\u062f\u0020\u0627\u0644\u0645\u062a\u0627\u0628\u0639\u0629",
  expenses: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062a",
  income: "\u0627\u0644\u0625\u064a\u0631\u0627\u062f\u0627\u062a",
  treatmentFiles: "\u0645\u0644\u0641\u0627\u062a\u0020\u0639\u0644\u0627\u062c\u064a\u0629",
  pharmacyMoves: "\u062d\u0631\u0643\u0627\u062a\u0020\u062f\u0648\u0627\u0626\u064a\u0629",
  todaySummary: "\u0645\u0644\u062e\u0635\u0020\u0627\u0644\u064a\u0648\u0645",
  quickAccess: "\u0627\u0644\u0648\u0635\u0648\u0644\u0020\u0627\u0644\u0633\u0631\u064a\u0639",
  patients: "\u0627\u0644\u0645\u0631\u0636\u0649",
  finance: "\u0627\u0644\u0645\u0627\u0644\u064a\u0629",
  pharmacy: "\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629",
  reports: "\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631",
  loading: "\u062c\u0627\u0631\u064a\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e\u002e\u002e",
  latestPatients: "\u0622\u062e\u0631\u0020\u0627\u0644\u0645\u0631\u0636\u0649",
  showAll: "\u0639\u0631\u0636\u0020\u0627\u0644\u0643\u0644",
  patient: "\u0645\u0631\u064a\u0636",
  year: "\u0633\u0646\u0629",
  ageUnknown: "\u0627\u0644\u0639\u0645\u0631\u0020\u063a\u064a\u0631\u0020\u0645\u062d\u062f\u062f",
  noPatients: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0633\u062c\u0644\u0627\u062a\u0020\u0645\u0631\u0636\u0649\u0020\u062d\u062f\u064a\u062b\u0629\u002e",
  latestNotifications: "\u0622\u062e\u0631\u0020\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a",
  noNotifications: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0625\u0634\u0639\u0627\u0631\u0627\u062a\u0020\u062d\u062f\u064a\u062b\u0629\u002e",
  underTreatment: "\u062a\u062d\u062a\u0020\u0627\u0644\u0639\u0644\u0627\u062c",
  newCase: "\u062c\u062f\u064a\u062f",
  pending: "\u0645\u0639\u0644\u0642",
  meem: "\u0645",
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
    {
      title: TEXT.patientsAndCases,
      value: String(totals.patients),
      hint: TEXT.thisMonth,
      href: "/patients",
      accent: "orange",
      icon: "patients",
    },
    {
      title: TEXT.prisoners,
      value: String(totals.prisoners),
      hint: TEXT.totalRecords,
      href: "/prisoners",
      accent: "green",
      icon: "prisoners",
    },
    {
      title: TEXT.activeFiles,
      value: String(totals.activeCases),
      hint: TEXT.underFollowUp,
      href: "/patients",
      accent: "purple",
      icon: "active",
    },
    {
      title: TEXT.expenses,
      value: formatCompactNumber(totals.expenses),
      hint: TEXT.thisMonth,
      href: "/finance",
      accent: "red",
      icon: "expenses",
    },
    {
      title: TEXT.income,
      value: formatCompactNumber(totals.revenue),
      hint: TEXT.thisMonth,
      href: "/finance",
      accent: "blue",
      icon: "income",
    },
    {
      title: TEXT.treatmentFiles,
      value: String(totals.treatmentFiles),
      hint: TEXT.pharmacyMoves,
      href: "/patients/pharmacy",
      accent: "cyan",
      icon: "files",
    },
  ];

  const latestPatients = patients.slice(0, 4);
  const latestNotifications = notifications.slice(0, 2);

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell home-mobile-shell space-y-4 md:space-y-5">
        <section className="space-y-3">
          <SectionHeader title={TEXT.todaySummary} />
          <div className="grid grid-cols-3 gap-2.5">
            {summaryCards.map((card) => (
              <SummaryMiniCard key={card.title} {...card} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <SectionHeader title={TEXT.quickAccess} />
          <div className="grid grid-cols-5 gap-2.5">
            <QuickLink href="/patients" label={TEXT.patients} accent="cyan" icon="patients" />
            <QuickLink href="/finance" label={TEXT.finance} accent="blue" icon="finance" />
            <QuickLink href="/patients/pharmacy" label={TEXT.pharmacy} accent="purple" icon="pharmacy" />
            <QuickLink href="/prisoners" label={TEXT.prisoners} accent="green" icon="prisoners" />
            <QuickLink href="/reports" label={TEXT.reports} accent="orange" icon="reports" />
          </div>
        </section>

        {!isReady ? <LoadingBlock label={TEXT.loading} /> : null}

        <section className="overflow-hidden rounded-[1.45rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] shadow-[0_20px_45px_rgba(0,0,0,0.28)]">
          <div className="flex items-center justify-between border-b border-[rgba(64,110,170,0.12)] px-4 py-3">
            <h2 className="text-[1.15rem] font-black">{TEXT.latestPatients}</h2>
            <Link href="/patients" className="text-sm font-bold text-sky-400">
              {TEXT.showAll}
            </Link>
          </div>

          <div className="divide-y divide-[rgba(64,110,170,0.12)]">
            {latestPatients.length ? (
              latestPatients.map((patient) => {
                const currentCase = patient.cases?.[0];
                return (
                  <Link
                    key={patient.id}
                    href={`/patients/${patient.id}`}
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.02]"
                  >
                    <span className="shrink-0 text-xl text-[var(--text-muted)]">‹</span>

                    <div className="min-w-0 flex-1 text-right">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={currentCase?.status} />
                        <p className="compact-clamp-1 text-[1.05rem] font-black">{patient.fullName}</p>
                      </div>
                      <p className="compact-clamp-1 mt-1 text-[13px] text-[var(--text-muted)]">
                        {TEXT.patient} • {patient.age ? `${patient.age} ${TEXT.year}` : TEXT.ageUnknown} • {formatPatientTime(patient.createdAt)}
                      </p>
                    </div>

                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,rgba(59,130,246,0.22),rgba(29,78,216,0.42))] text-lg font-black text-sky-100">
                      {getInitials(patient.fullName)}
                    </div>
                  </Link>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-sm text-[var(--text-muted)]">{TEXT.noPatients}</div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-[1.45rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] shadow-[0_20px_45px_rgba(0,0,0,0.28)]">
          <div className="flex items-center justify-between border-b border-[rgba(64,110,170,0.12)] px-4 py-3">
            <h2 className="text-[1.15rem] font-black">{TEXT.latestNotifications}</h2>
            <Link href="/notifications" className="text-sm font-bold text-sky-400">
              {TEXT.showAll}
            </Link>
          </div>

          <div className="space-y-2 px-3 py-3">
            {latestNotifications.length ? (
              latestNotifications.map((item) => (
                <Link
                  key={item.id}
                  href={item.href || "/notifications"}
                  className="flex items-center gap-3 rounded-[1.15rem] border border-[rgba(64,110,170,0.12)] bg-[rgba(12,25,43,0.82)] px-3 py-3"
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#f59e0b,#fb923c)] text-slate-950">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 5v14" strokeLinecap="round" />
                      <path d="M5 12h14" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <p className="compact-clamp-1 text-sm font-bold text-[var(--text-primary)]">{item.title}</p>
                    <p className="compact-clamp-1 mt-1 text-[12px] text-[var(--text-muted)]">{item.description}</p>
                  </div>
                  <span className="shrink-0 text-[12px] text-[var(--text-muted)]">{formatNotificationTime(item.createdAt)}</span>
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
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="text-[1.05rem] font-black text-[var(--text-primary)]">{title}</h2>
    </div>
  );
}

function SummaryMiniCard({ title, value, hint, href, accent, icon }: SummaryCard) {
  return (
    <Link
      href={href}
      className="flex min-h-[8.8rem] flex-col justify-between rounded-[1.35rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] p-3 shadow-[0_18px_34px_rgba(0,0,0,0.22)]"
    >
      <div className="flex items-start justify-between gap-2">
        <CardIcon accent={accent} icon={icon} />
        <p className="compact-clamp-2 text-right text-[13px] leading-6 text-[var(--text-soft)]">{title}</p>
      </div>

      <div className="text-right">
        <p className="compact-clamp-1 text-[1.9rem] font-black leading-none text-white">{value}</p>
        <p className="mt-2 text-[12px] text-[var(--text-muted)]">{hint}</p>
      </div>
    </Link>
  );
}

function QuickLink({
  href,
  label,
  accent,
  icon,
}: {
  href: string;
  label: string;
  accent: "orange" | "green" | "purple" | "blue" | "cyan";
  icon: "patients" | "finance" | "pharmacy" | "prisoners" | "reports";
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[6.3rem] flex-col items-center justify-center gap-2 rounded-[1.2rem] border border-[rgba(64,110,170,0.16)] bg-[linear-gradient(180deg,rgba(10,20,36,0.96),rgba(8,24,41,0.98))] px-2 py-3 text-center"
    >
      <CardIcon accent={accent} icon={icon} />
      <span className="compact-clamp-1 text-[12px] font-black text-[var(--text-primary)]">{label}</span>
    </Link>
  );
}

function CardIcon({
  accent,
  icon,
}: {
  accent: "orange" | "green" | "purple" | "red" | "blue" | "cyan";
  icon: "patients" | "prisoners" | "active" | "expenses" | "income" | "files" | "finance" | "pharmacy" | "reports";
}) {
  const colors: Record<string, string> = {
    orange: "text-amber-400 bg-amber-400/10",
    green: "text-emerald-400 bg-emerald-400/10",
    purple: "text-violet-400 bg-violet-400/10",
    red: "text-rose-400 bg-rose-400/10",
    blue: "text-sky-400 bg-sky-400/10",
    cyan: "text-cyan-400 bg-cyan-400/10",
  };

  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${colors[accent]}`}>
      {icon === "patients" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="8" cy="8" r="3" />
          <path d="M2.5 19a5.5 5.5 0 0 1 11 0" strokeLinecap="round" />
          <path d="M17 8a2.5 2.5 0 1 1 0 5" strokeLinecap="round" />
          <path d="M19 18a4.5 4.5 0 0 0-2.5-4" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "prisoners" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M8 3v18" strokeLinecap="round" />
          <path d="M16 3v18" strokeLinecap="round" />
          <path d="M4 7h16M4 17h16" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "active" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M4 6h8l2 2h6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {icon === "expenses" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="m6 15 4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 18H5" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "income" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="m6 14 4-4 3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 18H5" strokeLinecap="round" />
          <path d="M18 7h2v2" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "files" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M9 3h6l3 3v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 12h6" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "finance" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M6 18V9" strokeLinecap="round" />
          <path d="M12 18V5" strokeLinecap="round" />
          <path d="M18 18v-7" strokeLinecap="round" />
        </svg>
      ) : null}
      {icon === "pharmacy" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M10.5 20.5l10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
        </svg>
      ) : null}
      {icon === "reports" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M6 18V9" strokeLinecap="round" />
          <path d="M12 18V5" strokeLinecap="round" />
          <path d="M18 18v-7" strokeLinecap="round" />
        </svg>
      ) : null}
    </span>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const label = status || TEXT.underTreatment;
  const normalized = label.toLowerCase();

  let className = "bg-slate-500/12 text-slate-200";
  if (normalized.includes("\u0639\u0644\u0627\u062c")) className = "bg-emerald-500/12 text-emerald-300";
  if (normalized.includes(TEXT.newCase)) className = "bg-amber-500/12 text-amber-300";
  if (normalized.includes(TEXT.pending)) className = "bg-slate-500/12 text-slate-200";

  return <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${className}`}>{label}</span>;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return TEXT.meem;
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
}

function formatNotificationTime(value: string) {
  const date = new Date(value);
  return date.toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" });
}

function formatPatientTime(value: string) {
  const date = new Date(value);
  return date.toLocaleDateString("ar-YE", { month: "2-digit", day: "2-digit" });
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value || 0);
}
