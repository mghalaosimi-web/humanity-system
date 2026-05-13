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
      <div className="page-shell space-y-4 sm:space-y-6">
        <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="hero-panel p-4 sm:p-5 lg:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[var(--accent-strong)]">
                  M.GH.AL ERP
                </p>
                <h1 className="mt-2 text-xl font-black sm:text-2xl lg:text-4xl">لوحة التحكم التنفيذية</h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)] compact-clamp-2">
                  ملخص يومي سريع للمرضى والسجناء والمالية والصيدلية مع وصول مباشر للأقسام الأكثر استخدامًا.
                </p>
              </div>
              <UserAvatar
                name={user?.name || "مستخدم النظام"}
                imageUrl={user?.profileImageUrl ?? null}
                size="md"
                className="shrink-0 shadow-none"
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              <DashboardCard title="المرضى" value={String(dashboardStats.totalPatients)} hint="حالات نشطة" href="/patients" />
              <DashboardCard title="الحالات" value={String(dashboardStats.totalCases)} hint="ملفات علاجية" href="/patients" />
              <DashboardCard title="السجناء" value={String(dashboardStats.totalPrisoners)} hint="سجلات" href="/prisoners" />
              <DashboardCard title="الإشعارات" value={String(unreadCount)} hint="غير مقروء" href="/notifications" />
              <DashboardCard title="اعتماد المرضى" value={formatCurrency(dashboardStats.patientFinanceApproved)} hint="مالية" href="/finance" />
              <DashboardCard title="مصروف المرضى" value={formatCurrency(dashboardStats.patientFinanceUsed)} hint="مالية" href="/finance" />
              <DashboardCard title="اعتماد السجناء" value={formatCurrency(dashboardStats.prisonerFinanceApproved)} hint="سجون" href="/finance" />
              <DashboardCard title="مصروف السجناء" value={formatCurrency(dashboardStats.prisonerFinanceUsed)} hint="سجون" href="/finance" />
            </div>
          </div>

          <div className="glass-panel p-4 sm:p-5">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[var(--accent-strong)]">الحساب الحالي</p>
            <h2 className="mt-2 text-lg font-black sm:text-xl">{user?.name || "مستخدم النظام"}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{user?.role || "-"}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <PanelRow label="الحالة" value={user?.accountStatus || "-"} />
              <PanelRow label="القسم" value={user?.department || "-"} />
              <PanelRow label="إشعارات" value={String(unreadCount)} />
              <PanelRow label="الصيدلية" value={String(dashboardStats.pharmacyRecords)} />
              <PanelRow label="المستلزمات" value={String(dashboardStats.suppliesRecords)} />
              <PanelRow label="تنبيهات" value={String(dashboardStats.lowStock)} />
            </div>
          </div>
        </section>

        {!isReady ? <LoadingBlock label="جاري تحميل لوحة التحكم..." /> : null}

        <section className="glass-panel p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[var(--accent-strong)]">الوصول السريع</p>
              <h2 className="mt-1 text-lg font-black sm:text-xl">أقسامك الأساسية</h2>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
            {quickSections.filter((section) => section !== "cases").map((section) => (
              <Link
                key={section}
                href={SECTION_PATHS[section]}
                className="flex min-h-[5.4rem] flex-col justify-between rounded-[1.15rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-1)]"
              >
                <span className="text-[11px] text-[var(--muted)]">قسم</span>
                <h3 className="compact-clamp-2 text-sm font-black">{SECTION_LABELS[section]}</h3>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-3">
          <SimpleList
            title="آخر المرضى"
            items={patients.slice(0, 5).map((item) => ({
              key: item.id,
              title: item.fullName,
              subtitle: `${item.city || "مريض"} • ${item.phone || "بدون هاتف"}`,
              meta: "اليوم",
              href: `/patients/${item.id}`,
            }))}
            emptyTitle="لا توجد سجلات مرضى بعد."
          />
          <SimpleList
            title="آخر السجناء"
            items={prisoners.slice(0, 5).map((item) => ({
              key: item.id,
              title: item.name,
              subtitle: `${item.prisonName} • ${item.hospital}`,
              meta: item.prisonCity || "سجين",
              href: `/prisoners/${item.id}`,
            }))}
            emptyTitle="لا توجد سجلات سجناء بعد."
          />
          <SimpleList
            title="آخر الإشعارات"
            items={notifications.slice(0, 5).map((item) => ({
              key: item.id,
              title: item.title,
              subtitle: item.description,
              meta: unreadCount ? "جديد" : "مقروء",
              href: item.href || "/notifications",
            }))}
            emptyTitle="لا توجد إشعارات حالية."
          />
        </section>
      </div>
    </ProtectedPage>
  );
}

function DashboardCard({
  title,
  value,
  hint,
  href,
}: {
  title: string;
  value: string;
  hint: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-3 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-1)]"
    >
      <p className="compact-clamp-1 text-[11px] text-[var(--muted)]">{title}</p>
      <h2 className="mt-1.5 compact-clamp-1 text-sm font-black sm:text-base">{value}</h2>
      <p className="mt-1 text-[10px] text-[var(--accent-strong)]">{hint}</p>
    </Link>
  );
}

function PanelRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-3">
      <p className="text-[11px] text-[var(--muted)]">{label}</p>
      <p className="mt-1 compact-clamp-2 text-sm font-black">{value}</p>
    </div>
  );
}

function SimpleList({
  title,
  items,
  emptyTitle,
}: {
  title: string;
  items: Array<{ key: number | string; title: string; subtitle: string; meta: string; href: string }>;
  emptyTitle: string;
}) {
  return (
    <div className="glass-panel p-4 sm:p-5">
      <h2 className="text-lg font-black sm:text-xl">{title}</h2>
      <div className="mt-4 space-y-2.5">
        {items.length === 0 ? (
          <EmptyState title={emptyTitle} description="" />
        ) : (
          items.map((item) => (
            <MobileListCard
              key={item.key}
              leading={<UserAvatar name={item.title} size="sm" rounded="full" className="shadow-none" />}
              title={item.title}
              subtitle={item.subtitle}
              meta={item.meta}
              primaryAction={
                <Link
                  href={item.href}
                  className="rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-black text-slate-950"
                >
                  فتح
                </Link>
              }
              details={
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-[var(--text-muted)] compact-clamp-2">{item.subtitle}</p>
                  <Link href={item.href} className="text-xs font-bold text-[var(--accent)]">
                    الانتقال إلى السجل
                  </Link>
                </div>
              }
            />
          ))
        )}
      </div>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}
