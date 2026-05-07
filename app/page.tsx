"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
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
  }, [cases, patients.length, pharmacy, prisoners, supplies.length]);

  const isReady =
    casesReady && prisonersReady && pharmacyReady && suppliesReady && patientsReady;

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="hero-panel p-7">
            <p className="text-sm font-bold text-[var(--accent-strong)]">M.GH.AL ERP</p>
            <h1 className="mt-3 text-3xl font-black md:text-5xl">لوحة التحكم التنفيذية</h1>
            <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
              عرض موحد للحالات والمرضى والسجناء والمالية والصيدلية مع فصل واضح بين
              الوحدات حسب الصلاحيات.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <DashboardCard title="المرضى" value={String(dashboardStats.totalPatients)} href="/patients" />
              <DashboardCard title="الحالات" value={String(dashboardStats.totalCases)} href="/cases" />
              <DashboardCard title="السجناء" value={String(dashboardStats.totalPrisoners)} href="/prisoners" />
              <DashboardCard title="إشعارات جديدة" value={String(unreadCount)} href="/notifications" />
              <DashboardCard
                title="اعتماد المرضى"
                value={formatCurrency(dashboardStats.patientFinanceApproved)}
                href="/finance"
              />
              <DashboardCard
                title="مصروف المرضى"
                value={formatCurrency(dashboardStats.patientFinanceUsed)}
                href="/finance"
              />
              <DashboardCard
                title="اعتماد السجناء"
                value={formatCurrency(dashboardStats.prisonerFinanceApproved)}
                href="/finance"
              />
              <DashboardCard
                title="مصروف السجناء"
                value={formatCurrency(dashboardStats.prisonerFinanceUsed)}
                href="/finance"
              />
            </div>
          </div>

          <div className="glass-panel p-7">
            <p className="text-sm font-bold text-[var(--accent-strong)]">الحساب الحالي</p>
            <h2 className="mt-3 text-2xl font-black">{user?.name || "مستخدم النظام"}</h2>
            <p className="mt-1 text-[var(--muted)]">{user?.role || "-"}</p>
            <div className="mt-6 space-y-3">
              <PanelRow label="الحالة" value={user?.accountStatus || "-"} />
              <PanelRow label="القسم" value={user?.department || "-"} />
              <PanelRow label="الإشعارات غير المقروءة" value={String(unreadCount)} />
              <PanelRow label="حركات الصيدلية" value={String(dashboardStats.pharmacyRecords)} />
              <PanelRow label="تنبيهات المخزون" value={String(dashboardStats.lowStock)} />
            </div>
          </div>
        </section>

        {!isReady ? <LoadingBlock label="جارٍ تحميل لوحة التحكم..." /> : null}

        <section className="glass-panel p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">الوصول السريع</p>
              <h2 className="text-2xl font-black">الوحدات المتاحة لك</h2>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {quickSections.map((section) => (
              <Link
                key={section}
                href={SECTION_PATHS[section]}
                className="rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-1)]"
              >
                <p className="text-sm text-[var(--muted)]">قسم النظام</p>
                <h3 className="mt-3 text-xl font-black">{SECTION_LABELS[section]}</h3>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-3">
          <SimpleList
            title="آخر المرضى"
            items={patients.slice(0, 5).map((item) => ({
              title: item.fullName,
              subtitle: item.city || item.phone || "بدون بيانات إضافية",
              href: `/patients/${item.id}`,
            }))}
            emptyTitle="لا توجد سجلات مرضى بعد."
          />
          <SimpleList
            title="آخر السجناء"
            items={prisoners.slice(0, 5).map((item) => ({
              title: item.name,
              subtitle: `${item.prisonName} - ${item.hospital}`,
              href: `/prisoners/${item.id}`,
            }))}
            emptyTitle="لا توجد سجلات سجناء بعد."
          />
          <SimpleList
            title="آخر الإشعارات"
            items={notifications.slice(0, 5).map((item) => ({
              title: item.title,
              subtitle: item.description,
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
  href,
}: {
  title: string;
  value: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 transition hover:border-[var(--accent)]/40 hover:bg-[var(--surface-1)]"
    >
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-2 text-lg font-black">{value}</h2>
    </Link>
  );
}

function PanelRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-1 font-black">{value}</p>
    </div>
  );
}

function SimpleList({
  title,
  items,
  emptyTitle,
}: {
  title: string;
  items: Array<{ title: string; subtitle: string; href: string }>;
  emptyTitle: string;
}) {
  return (
    <div className="glass-panel p-6">
      <h2 className="text-2xl font-black">{title}</h2>
      <div className="mt-5 space-y-3">
        {items.length === 0 ? (
          <EmptyState title={emptyTitle} description="" />
        ) : (
          items.map((item, index) => (
            <Link
              key={`${item.title}-${index}`}
              href={item.href}
              className="block rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 transition hover:border-[var(--accent)]/40"
            >
              <h3 className="font-black">{item.title}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.subtitle}</p>
            </Link>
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
