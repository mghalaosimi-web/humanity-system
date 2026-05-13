"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import MobileListCard from "@/components/shared/mobile-list-card";
import UserAvatar from "@/components/shared/user-avatar";
import { useNotifications } from "@/hooks/use-notifications";
import { fetchPatients } from "@/lib/api-client";
import { SECTION_LABELS, SECTION_PATHS, getAllowedSections } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { useCasesData, usePharmacyData, usePrisonersData, useSuppliesData } from "@/hooks/use-system-data";
import type { AppSection } from "@/types/auth";
import type { PatientRecord } from "@/types/patient";

export default function Home() {
  const { user } = useCurrentUser();
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: pharmacy, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const { latestItems: notifications, unreadCount } = useNotifications();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientsReady, setPatientsReady] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPatients = async () => {
      try {
        const records = await fetchPatients();
        if (!active) return;
        setPatients(records);
      } catch {
        if (!active) return;
        setPatients([]);
      } finally {
        if (active) setPatientsReady(true);
      }
    };
    void loadPatients();
    return () => { active = false; };
  }, []);

  const quickSections: AppSection[] = user
    ? getAllowedSections(user.role, user.permissions ?? [], user.allowedModules ?? [])
    : ["dashboard"];

  const dashboardStats = useMemo(() => {
    const patientFinanceApproved = cases.reduce((sum, item) => sum + item.approvedAmount, 0);
    const patientFinanceUsed = cases.reduce((sum, item) => sum + item.usedAmount, 0);
    const prisonerFinanceApproved = prisoners.reduce((sum, item) => sum + item.approvedAmount, 0);
    const prisonerFinanceUsed = prisoners.reduce((sum, item) => sum + item.usedAmount, 0);
    return {
      totalPatients: patients.length,
      totalCases: cases.length,
      totalPrisoners: prisoners.length,
      patientFinanceApproved,
      patientFinanceUsed,
      prisonerFinanceApproved,
      prisonerFinanceUsed,
      pharmacyRecords: pharmacy.length,
      suppliesRecords: supplies.length,
      lowStock: 0,
    };
  }, [cases, patients.length, pharmacy.length, prisoners, supplies.length]);

  const isReady = casesReady && prisonersReady && pharmacyReady && suppliesReady && patientsReady;

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-4">
        
        {/* EXECUTIVE KPI GRID */}
        <section className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <DashboardCard title="المرضى" value={String(dashboardStats.totalPatients)} icon="users" accent="orange" href="/patients" status="إجمالي مسجل" />
          <DashboardCard title="السجناء" value={String(dashboardStats.totalPrisoners)} icon="shield" accent="green" href="/prisoners" status="سجين مسجل" />
          <DashboardCard title="ملفات نشطة" value={String(dashboardStats.totalCases)} icon="folder" accent="purple" href="/patients" status="حالة قيد العلاج" />
          <DashboardCard title="المصروفات" value={formatCurrency(dashboardStats.patientFinanceUsed + dashboardStats.prisonerFinanceUsed)} icon="trending-down" accent="red" href="/finance" status="إجمالي الصرف" />
          <DashboardCard title="الإيرادات" value={formatCurrency(dashboardStats.patientFinanceApproved + dashboardStats.prisonerFinanceApproved)} icon="trending-up" accent="blue" href="/finance" status="إجمالي الاعتماد" />
          <DashboardCard title="ملفات علاجية" value={String(dashboardStats.pharmacyRecords)} icon="pill" accent="turquoise" href="/patients/pharmacy" status="صرف أدوية" />
        </section>

        {/* QUICK ACTIONS */}
        <section className="mb-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-muted)]">وصول سريع</h2>
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-5">
            {[
              { section: "patients", icon: "users", color: "text-orange-400 bg-orange-400/10" },
              { section: "finance", icon: "credit-card", color: "text-emerald-400 bg-emerald-400/10" },
              { section: "pharmacy", icon: "pill", color: "text-violet-400 bg-violet-400/10" },
              { section: "prisoners", icon: "shield", color: "text-sky-400 bg-sky-400/10" },
              { section: "reports", icon: "file-text", color: "text-rose-400 bg-rose-400/10" },
            ].map((item) => (
              <Link
                key={item.section}
                href={SECTION_PATHS[item.section as AppSection] || "/"}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-2 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-3)] active:scale-95"
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {item.icon === "users" && <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>}
                    {item.icon === "credit-card" && <><rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" /></>}
                    {item.icon === "pill" && <path d="M10.5 20.5l10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />}
                    {item.icon === "shield" && <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />}
                    {item.icon === "file-text" && <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></>}
                  </svg>
                </div>
                <span className="compact-clamp-1 text-[9px] font-black">{SECTION_LABELS[item.section as AppSection]}</span>
              </Link>
            ))}
          </div>
        </section>

        {!isReady ? <LoadingBlock label="جاري تحميل البيانات..." /> : null}

        {/* COMPACT FINANCE SUMMARIES */}
        <section className="grid gap-2 sm:grid-cols-2">
          <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm" open>
            <summary className="flex cursor-pointer items-center justify-between p-3 marker:hidden">
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--text-primary)]">مالية المرضى</span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </summary>
            <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3 grid grid-cols-2 gap-2">
              <PanelRow label="الاعتمادات" value={formatCurrency(dashboardStats.patientFinanceApproved)} />
              <PanelRow label="المصروفات" value={formatCurrency(dashboardStats.patientFinanceUsed)} />
            </div>
          </details>

          <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm" open>
            <summary className="flex cursor-pointer items-center justify-between p-3 marker:hidden">
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--text-primary)]">مالية السجناء</span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </summary>
            <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-3 grid grid-cols-2 gap-2">
              <PanelRow label="الاعتمادات" value={formatCurrency(dashboardStats.prisonerFinanceApproved)} />
              <PanelRow label="المصروفات" value={formatCurrency(dashboardStats.prisonerFinanceUsed)} />
            </div>
          </details>
        </section>

        {/* LISTS - COMPACT CARDS */}
        <section className="space-y-3">
          <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] p-3">
              <span className="text-xs font-black text-[var(--text-primary)]">آخر المرضى المضافين</span>
            </div>
            <div className="p-2 space-y-1.5">
              {patients.slice(0, 4).map((item) => (
                <Link key={item.id} href={`/patients/${item.id}`} className="flex items-center justify-between rounded-xl p-2 transition hover:bg-[var(--surface-1)] active:scale-95">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/20 font-black text-[var(--accent)] text-xs">
                      {item.fullName.charAt(0) || "م"}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-[var(--text-primary)]">{item.fullName}</p>
                      <p className="truncate text-[9px] text-[var(--text-muted)]">مريض • {item.city || "-"} • {new Date(item.createdAt).toLocaleDateString("ar-YE")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[8px] font-bold text-emerald-500">مكتمل</span>
                    <svg viewBox="0 0 24 24" className="h-4 w-4 text-[var(--text-soft)] rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] p-3">
              <span className="text-xs font-black text-[var(--text-primary)]">أحدث الإشعارات</span>
            </div>
            <div className="p-2 space-y-1.5">
              {notifications.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-start gap-2 rounded-xl p-2 transition hover:bg-[var(--surface-1)]">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="compact-clamp-1 text-xs font-black text-[var(--text-primary)]">{item.title}</p>
                    <p className="compact-clamp-1 text-[9px] text-[var(--text-muted)] mt-0.5">{item.description}</p>
                  </div>
                  <span className="text-[8px] text-[var(--text-soft)] shrink-0">{new Date(item.createdAt).toLocaleTimeString("ar-YE", { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </ProtectedPage>
  );
}

function DashboardCard({ title, value, href, accent, icon, status }: { title: string; value: string; href: string; accent: string; icon: string; status: string }) {
  const colorMap: Record<string, string> = {
    orange: "text-orange-400 bg-orange-400/10",
    green: "text-emerald-400 bg-emerald-400/10",
    purple: "text-violet-400 bg-violet-400/10",
    red: "text-rose-400 bg-rose-400/10",
    blue: "text-blue-400 bg-blue-400/10",
    turquoise: "text-cyan-400 bg-cyan-400/10",
  };
  
  return (
    <Link href={href} className="relative flex flex-col justify-between overflow-hidden rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-2 transition hover:border-[var(--accent)] hover:bg-[var(--surface-2)] active:scale-95">
      <div className="flex items-start justify-between">
        <div className={`flex h-6 w-6 items-center justify-center rounded-lg ${colorMap[accent]}`}>
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {icon === "users" && <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>}
            {icon === "shield" && <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />}
            {icon === "folder" && <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />}
            {icon === "trending-down" && <><polyline points="23 18 13.5 8.5 8.5 13.5 1 6" /><polyline points="17 18 23 18 23 12" /></>}
            {icon === "trending-up" && <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>}
            {icon === "pill" && <path d="M10.5 20.5l10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />}
          </svg>
        </div>
      </div>
      <div className="mt-2">
        <h2 className="text-sm font-black text-[var(--text-primary)]">{value}</h2>
        <p className="text-[9px] font-bold text-[var(--text-muted)] truncate">{title}</p>
        <p className="mt-0.5 text-[8px] text-[var(--text-soft)] truncate">{status}</p>
      </div>
    </Link>
  );
}

function PanelRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-center rounded-xl bg-[var(--surface-2)] p-2">
      <p className="text-[9px] font-bold text-[var(--text-muted)]">{label}</p>
      <p className="mt-0.5 text-xs font-black text-[var(--text-primary)] truncate">{value}</p>
    </div>
  );
}

function SimpleListAccordion({ title, items, emptyTitle, defaultOpen = false }: { title: string; items: any[]; emptyTitle: string; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] shadow-sm" open={defaultOpen}>
      <summary className="flex cursor-pointer items-center justify-between p-3.5 marker:hidden">
        <span className="text-xs font-black text-[var(--text-primary)]">{title}</span>
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-[var(--text-muted)] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </summary>
      <div className="border-t border-[var(--border-color)] bg-[var(--surface-1)] p-2 space-y-1.5">
        {items.length === 0 ? (
          <div className="py-4 text-center text-xs text-[var(--text-muted)]">{emptyTitle}</div>
        ) : (
          items.map((item) => (
            <Link key={item.key} href={item.href} className="flex items-center justify-between rounded-xl p-2.5 transition hover:bg-[var(--surface-2)] active:scale-95">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-black text-[var(--text-primary)]">{item.title}</p>
                <p className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">{item.subtitle}</p>
              </div>
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[var(--text-soft)] rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </Link>
          ))
        )}
      </div>
    </details>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}
