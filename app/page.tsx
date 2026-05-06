"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import Link from "next/link";
import MgBrand from "@/components/branding/mg-brand";
import LoadingBlock from "@/components/feedback/loading-block";
import EmptyState from "@/components/feedback/empty-state";
import ProtectedPage from "@/components/layout/protected-page";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useAuditLog } from "@/hooks/use-audit-log";
import { useNotifications } from "@/hooks/use-notifications";
import {
  useCasesData,
  usePharmacyData,
  usePrisonersData,
  useSuppliesData,
} from "@/hooks/use-system-data";
import {
  formatCurrency,
  getCaseFinancialStatus,
  getCaseRemainingAmount,
  getFinancialStatusTone,
} from "@/lib/cases";
import {
  SECTION_LABELS,
  SECTION_PATHS,
  getAllowedSections,
} from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import {
  getPrisonerFinancialStatus,
  getPrisonerStatusTone,
} from "@/lib/prisoners";
import type { AppSection } from "@/types/auth";

const LineChartCard = dynamic(() => import("@/components/dashboard/line-chart-card"));
const DonutChartCard = dynamic(() => import("@/components/dashboard/donut-chart-card"));

export default function Home() {
  const { user } = useCurrentUser();
  const { records: cases, isReady: casesReady } = useCasesData();
  const { records: prisoners, isReady: prisonersReady } = usePrisonersData();
  const { records: treatments, isReady: pharmacyReady } = usePharmacyData();
  const { records: supplies, isReady: suppliesReady } = useSuppliesData();
  const { records: attachments, isReady: attachmentsReady } = useAttachmentsData();
  const { entries: auditEntries } = useAuditLog();
  const { latestItems: notifications, unreadCount } = useNotifications();
  const { records: medicines } = usePharmacyData();
  const isEndingSoon = (approvedAmount: number, usedAmount: number, approvedType?: string) =>
    !approvedType?.includes("ظ…ظپطھظˆط­") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8;
  const isEnded = (approvedAmount: number, usedAmount: number, approvedType?: string) =>
    !approvedType?.includes("ظ…ظپطھظˆط­") &&
    approvedAmount > 0 &&
    usedAmount >= approvedAmount;

  const lowStockMeds = medicines.filter((m: any) => m.stockQuantity <= m.minStockAlert);

  const totalApproved =
    cases.reduce((sum, item) => sum + item.approvedAmount, 0) +
    prisoners.reduce((sum, item) => sum + item.approvedAmount, 0);
  const totalUsed =
    cases.reduce((sum, item) => sum + item.usedAmount, 0) +
    prisoners.reduce((sum, item) => sum + item.usedAmount, 0) +
    treatments.reduce((sum, item) => sum + item.price, 0) +
    supplies.reduce((sum, item) => sum + item.price, 0);
  const criticalCases = cases.filter((item) => item.caseType === "حالة حرجة");
  const sanaaTransfers = [
    ...cases.filter((item) => item.hospital.includes("صنعاء")),
    ...prisoners.filter((item) => item.referredToSanaa),
  ];
  const endingSoonCount =
    cases.filter((item) => isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType))
      .length +
    prisoners.filter((item) => isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType)).length;
  const endedCount =
    cases.filter((item) => isEnded(item.approvedAmount, item.usedAmount, item.approvedType)).length +
    prisoners.filter((item) => isEnded(item.approvedAmount, item.usedAmount, item.approvedType)).length;
  const urgentCases = cases.filter(
    (item) =>
      item.caseType === "حالة حرجة" ||
      isEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType) ||
      isEnded(item.approvedAmount, item.usedAmount, item.approvedType),
  );
  const quickSections: AppSection[] = user
    ? getAllowedSections(user.role)
    : ["dashboard"];
  const highestCostCases = [
    ...cases.map((item) => ({
      id: `case-${item.id}`,
      name: item.name,
      hospital: item.hospital,
      branch: item.branch,
      usedAmount: item.usedAmount,
    })),
    ...prisoners.map((item) => ({
      id: `prisoner-${item.id}`,
      name: item.name,
      hospital: item.hospital,
      branch: item.prisonCity,
      usedAmount: item.usedAmount,
    })),
  ]
    .sort((first, second) => second.usedAmount - first.usedAmount)
    .slice(0, 4);
  const spendingTrend = [
    {
      label: "الحالات",
      value: cases.reduce((sum, item) => sum + item.usedAmount, 0),
    },
    {
      label: "السجناء",
      value: prisoners.reduce((sum, item) => sum + item.usedAmount, 0),
    },
    {
      label: "الصيدلية",
      value: treatments.reduce((sum, item) => sum + item.price, 0),
    },
    {
      label: "المستلزمات",
      value: supplies.reduce((sum, item) => sum + item.price, 0),
    },
  ];
  const dashboardMix = [
    { label: "حالات عامة", value: cases.length, color: "var(--accent)" },
    { label: "سجناء", value: prisoners.length, color: "#38bdf8" },
    { label: "تنبيهات", value: notifications.length, color: "#f59e0b" },
    { label: "مرفقات", value: attachments.length, color: "#a78bfa" },
  ];

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell">
        <div className="space-y-8">
          <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="hero-panel rounded-[2rem] p-7">
              <MgBrand subtitle="لوحة تنفيذية فاخرة وسريعة للمؤسسة" />
              <p className="text-sm font-semibold text-[var(--accent)]">
                لوحة التحكم الرئيسية
              </p>
              <h1 className="mt-3 text-4xl font-black leading-tight">
                نظام المؤسسة الإنسانية
              </h1>
              <p className="mt-4 max-w-3xl leading-8 text-[var(--text-muted)]">
                منصة تشغيل موحدة لإدارة الحالات المرضية والإنسانية، السجناء الخارجين
                للعلاج، الاعتمادات المالية، الصيدلية، المستلزمات الطبية، والإدارة
                التشغيلية اليومية بصلاحيات واضحة وسجل نشاط حي.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <HeroCard title="الحالات المسجلة" value={(cases?.length ?? 0).toString()} />
                <HeroCard title="السجناء" value={(prisoners?.length ?? 0).toString()} />
                <HeroCard title="الحالات الحرجة" value={(criticalCases?.length ?? 0).toString()} />
                <HeroCard title="تحويلات صنعاء" value={(sanaaTransfers?.length ?? 0).toString()} />
                <HeroCard title="إجمالي الاعتماد" value={formatCurrency(totalApproved)} />
                <HeroCard title="إجمالي المصروف" value={formatCurrency(totalUsed)} />
                <HeroCard title="قارب على الانتهاء" value={(endingSoonCount ?? 0).toString()} />
                <HeroCard title="منتهي الاعتماد" value={(endedCount ?? 0).toString()} />
                <HeroCard
                  title="تكلفة الصيدلية"
                  value={formatCurrency(
                    treatments.reduce((sum, item) => sum + item.price, 0),
                  )}
                />
                <HeroCard
                  title="تكلفة المستلزمات"
                  value={formatCurrency(
                    supplies.reduce((sum, item) => sum + item.price, 0),
                  )}
                />
                <HeroCard title="إشعارات جديدة" value={(unreadCount ?? 0).toString()} />
                <HeroCard title="المرفقات الطبية" value={(attachments?.length ?? 0).toString()} />
              </div>
            </div>

            <div className="glass-panel rounded-[2rem] p-7">
              <p className="text-sm font-semibold text-[var(--accent)]">
                الحساب الحالي
              </p>
              <h2 className="mt-3 text-2xl font-bold">{user?.name}</h2>
              <p className="mt-1 text-[var(--text-muted)]">{user?.role}</p>
              <p className="mt-4 leading-8 text-[var(--text-muted)]">
                تعرض لك الواجهة الوحدات والإجراءات حسب دورك الحالي، مع إشعارات حيّة،
                تنبيهات تشغيلية، وسجل نشاط يساعد الإدارة على اتخاذ القرار بسرعة.
              </p>

              <div className="mt-6 space-y-3">
                <RoadmapItem>
                  الحساب: <span className="font-black">{user?.accountStatus}</span>
                </RoadmapItem>
                <RoadmapItem>
                  إشعارات غير مقروءة: <span className="font-black">{unreadCount}</span>
                </RoadmapItem>
                <RoadmapItem>
                  آخر نشاطات مرصودة:{" "}
                  <span className="font-black">{auditEntries.length}</span>
                </RoadmapItem>
              </div>
            </div>
          </section>

          {!casesReady ||
          !prisonersReady ||
          !pharmacyReady ||
          !suppliesReady ||
          !attachmentsReady ? (
            <LoadingBlock label="جارٍ تحميل لوحة التحكم الذكية..." />
          ) : null}

          <section className="glass-panel rounded-[2rem] p-6 border-amber-500/30 bg-amber-500/5">
            <div className="flex items-center gap-3 mb-6">
              <span className="text-2xl">✨</span>
              <div>
                <p className="text-sm font-semibold text-amber-500">الذكاء التشغيلي</p>
                <h2 className="text-2xl font-bold">تنبيهات تحتاج انتباه</h2>
              </div>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {unreadCount > 0 && (
                <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
                  <p className="text-xs font-bold text-sky-400 uppercase">إشعارات</p>
                  <p className="mt-1 font-bold text-white">لديك {unreadCount} تنبيهات غير مقروءة</p>
                  <Link href="/notifications" className="mt-3 inline-block text-xs font-bold text-sky-400 hover:underline">عرض المركز &rarr;</Link>
                </div>
              )}
              {endingSoonCount > 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                  <p className="text-xs font-bold text-amber-400 uppercase">المالية</p>
                  <p className="mt-1 font-bold text-white">{endingSoonCount} حالات قاربت على انتهاء الاعتماد</p>
                  <Link href="/finance" className="mt-3 inline-block text-xs font-bold text-amber-400 hover:underline">مراجعة المالية &rarr;</Link>
                </div>
              )}
              {endedCount > 0 && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
                  <p className="text-xs font-bold text-rose-400 uppercase">المالية</p>
                  <p className="mt-1 font-bold text-white">{endedCount} حالات تجاوزت السقف المالي</p>
                  <Link href="/finance" className="mt-3 inline-block text-xs font-bold text-rose-400 hover:underline">اتخاذ قرار &rarr;</Link>
                </div>
              )}
              {lowStockMeds.length > 0 && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
                  <p className="text-xs font-bold text-rose-400 uppercase">الصيدلية</p>
                  <p className="mt-1 font-bold text-white">{lowStockMeds.length} أدوية منخفضة المخزون</p>
                  <Link href="/patients/pharmacy" className="mt-3 inline-block text-xs font-bold text-rose-400 hover:underline">طلب توريد &rarr;</Link>
                </div>
              )}
              {cases.filter(c => !c.profileImageUrl).length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase">البيانات</p>
                  <p className="mt-1 font-bold text-white">يوجد حالات بدون صور تعريفية</p>
                  <Link href="/cases" className="mt-3 inline-block text-xs font-bold text-slate-400 hover:underline">تحديث البيانات &rarr;</Link>
                </div>
              )}
            </div>
          </section>

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--accent)]">
                  الوصول السريع
                </p>
                <h2 className="text-2xl font-bold">الأقسام المتاحة</h2>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {quickSections.map((section) => (
                <Link
                  key={section}
                  href={SECTION_PATHS[section]}
                  className="hover-lift group rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5"
                >
                  <p className="text-sm text-[var(--text-muted)] transition group-hover:text-[var(--accent)]">
                    قسم النظام
                  </p>
                  <h3 className="mt-3 text-xl font-bold">
                    {SECTION_LABELS[section]}
                  </h3>
                </Link>
              ))}
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="glass-panel rounded-[2rem] p-6">
              <p className="text-sm font-semibold text-[var(--accent)]">
                تنبيهات تشغيلية
              </p>
              <h2 className="mt-2 text-2xl font-bold">
                الملفات الحرجة أو القريبة من انتهاء الاعتماد
              </h2>

              <div className="mt-6 space-y-4">
                {urgentCases.length ? (
                  urgentCases.slice(0, 5).map((item) => {
                    const status = getCaseFinancialStatus(item);
                    const remaining = getCaseRemainingAmount(item);

                    return (
                      <div
                        key={item.id}
                        className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                          <div>
                            <h3 className="text-lg font-bold">{item.name}</h3>
                            <p className="mt-1 text-sm text-[var(--text-muted)]">
                              {item.caseType} - {item.hospital}
                            </p>
                          </div>
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getFinancialStatusTone(
                              status,
                            )}`}
                          >
                            {status}
                          </span>
                        </div>
                        <p className="mt-3 text-sm text-[var(--text-muted)]">
                          المتبقي:{" "}
                          {remaining === null
                            ? "اعتماد مفتوح"
                            : formatCurrency(remaining)}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-5 text-[var(--text-muted)]">
                    لا توجد تنبيهات حالية.
                  </div>
                )}
              </div>
            </div>

            <div className="glass-panel rounded-[2rem] p-6">
              <p className="text-sm font-semibold text-[var(--accent)]">
                الذكاء التشغيلي
              </p>
              <h2 className="mt-2 text-2xl font-bold">
                مؤشرات آنية على الحركة داخل النظام
              </h2>
              <div className="mt-6 space-y-4">
                <RoadmapItem>
                  إجمالي المرفقات الطبية المحفوظة: {attachments.length}
                </RoadmapItem>
                <RoadmapItem>إشعارات نشطة: {notifications.length}</RoadmapItem>
                <RoadmapItem>
                  تنبيهات الحسابات بانتظار الموافقة تضاف تلقائيًا من دورة الموظفين.
                </RoadmapItem>
                <RoadmapItem>
                  كل عملية مهمة تسجل في سجل النشاط ويمكن متابعتها من صفحة مستقلة.
                </RoadmapItem>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_1fr_1fr]">
            <DashboardList
              title="آخر الحالات"
              items={cases.slice(0, 4).map((item) => ({
                title: item.name,
                subtitle: `${item.caseType} - ${item.hospital}`,
                badge: getCaseFinancialStatus(item),
                tone: getFinancialStatusTone(getCaseFinancialStatus(item)),
              }))}
            />
            <DashboardList
              title="آخر السجناء"
              items={prisoners.slice(0, 4).map((item) => ({
                title: item.name,
                subtitle: `${item.prisonName} - ${item.hospital}`,
                badge: getPrisonerFinancialStatus(item),
                tone: getPrisonerStatusTone(getPrisonerFinancialStatus(item)),
              }))}
            />
            <DashboardList
              title="آخر الإشعارات"
              items={notifications.slice(0, 4).map((item) => ({
                title: item.title,
                subtitle: item.description,
                badge: item.status,
                tone:
                  item.tone === "danger"
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                    : item.tone === "warning"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      : item.tone === "success"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-sky-500/30 bg-sky-500/10 text-sky-300",
              }))}
            />
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <LineChartCard
              title="الإنفاق التشغيلي"
              subtitle="حركة المصروف عبر الوحدات الرئيسية"
              points={spendingTrend}
            />
            <DonutChartCard
              title="توزيع المؤشرات"
              subtitle="صورة سريعة عن مكونات العمل الحالية"
              segments={dashboardMix}
            />
          </section>

          <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <div className="glass-panel rounded-[2rem] p-6">
              <h2 className="text-2xl font-black">أعلى الملفات تكلفة</h2>
              <div className="mt-5 space-y-3">
                {highestCostCases.length ? (
                  highestCostCases.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-black">{item.name}</p>
                          <p className="mt-1 text-sm text-[var(--text-muted)]">
                            {item.hospital} - {item.branch}
                          </p>
                        </div>
                        <span className="text-sm font-black text-[var(--accent-strong)]">
                          {formatCurrency(item.usedAmount)}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="لا توجد ملفات مالية"
                    description="ستظهر هنا أعلى الحالات أو السجناء تكلفة عند توفر البيانات."
                  />
                )}
              </div>
            </div>

            <div className="glass-panel rounded-[2rem] p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-black">آخر الأنشطة</h2>
                <Link
                  href="/activity"
                  className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
                >
                  عرض الكل
                </Link>
              </div>

              <div className="mt-5 space-y-3">
                {auditEntries.length ? (
                  auditEntries.slice(0, 6).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-black">
                            {entry.actorName} - {entry.action}
                          </p>
                          <p className="mt-1 text-sm text-[var(--text-muted)]">
                            {entry.details}
                          </p>
                        </div>
                        <span className="text-xs text-[var(--text-muted)]">
                          {new Date(entry.createdAt).toLocaleString("ar-YE")}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="لا يوجد سجل نشاط بعد"
                    description="ستظهر هنا عمليات الإضافة والتعديل والحذف وتسجيل الدخول."
                  />
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </ProtectedPage>
  );
}

function HeroCard({ title, value }: { title: string; value?: string | number | null }) {
  return (
    <div className="hover-lift rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      <h2 className="mt-2 text-lg font-bold">{String(value ?? "")}</h2>
    </div>
  );
}

function RoadmapItem({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-4 text-[var(--text-muted)]">
      {children}
    </div>
  );
}

function DashboardList({
  title,
  items,
}: {
  title: string;
  items: { title: string; subtitle: string; badge: string; tone: string }[];
}) {
  return (
    <div className="glass-panel rounded-[2rem] p-6">
      <h2 className="text-2xl font-black">{title}</h2>
      <div className="mt-5 space-y-3">
        {items.length ? (
          items.map((item) => (
            <div
              key={`${item.title}-${item.subtitle}`}
              className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-black">{item.title}</h3>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {item.subtitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-black ${item.tone}`}
                >
                  {item.badge}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-5 text-center text-[var(--text-muted)]">
            لا توجد بيانات حالية.
          </div>
        )}
      </div>
    </div>
  );
}
