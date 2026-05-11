"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { fetchUserDetails } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuditLogEntry } from "@/types/audit";
import { USER_ROLES, type AppUser } from "@/types/auth";

type TabId = "overview" | "permissions" | "activity" | "allowances";

type UserDetailPayload = AppUser & {
  permissionsSummary?: {
    modulesCount: number;
    readableModules: string[];
    readableCount: number;
  };
  recentActivity?: AuditLogEntry[];
};

const tabs: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "نظرة عامة" },
  { id: "permissions", label: "الصلاحيات" },
  { id: "activity", label: "النشاط" },
  { id: "allowances", label: "مبالغ الموظف" },
];

const elevatedRoles = new Set([USER_ROLES[0], USER_ROLES[1], USER_ROLES[2]]);

export default function UserDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [record, setRecord] = useState<UserDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const canViewUsers = !!user && (canUserPerform(user, "employees", "read") || canUserPerform(user, "employees", "update") || elevatedRoles.has(user.role));

  useEffect(() => {
    if (!canViewUsers) {
      return;
    }

    let active = true;
    setLoading(true);
    setError("");

    void fetchUserDetails<UserDetailPayload>(Number(resolvedParams.id))
      .then((payload) => {
        if (!active) {
          return;
        }
        setRecord(payload);
      })
      .catch((fetchError) => {
        if (!active) {
          return;
        }
        setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل بيانات المستخدم.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [canViewUsers, resolvedParams.id]);

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        {!canViewUsers ? (
          <PermissionDeniedCard />
        ) : (
          <>
            <section className="hero-panel p-6 lg:p-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-4xl">
                  <p className="text-sm font-bold text-[var(--accent-strong)]">ملف مستخدم</p>
                  <h1 className="mt-3 text-3xl font-black md:text-5xl">
                    {record?.name || "تفاصيل المستخدم"}
                  </h1>
                  <p className="mt-4 leading-8 text-[var(--muted)]">
                    عرض منظم لبيانات الحساب، الدور، الحالة، آخر النشاط، وملخص الصلاحيات الحالية لهذا المستخدم.
                  </p>
                </div>
                <Link href="/users" className={backLinkClassName}>
                  العودة إلى /users
                </Link>
              </div>
            </section>

            <section className="glass-panel p-4">
              <div className="flex flex-wrap gap-3">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full px-5 py-2.5 text-sm font-black transition ${
                      activeTab === tab.id
                        ? "bg-[var(--accent)] text-slate-950 shadow-[0_14px_30px_var(--accent-ring)]"
                        : "border border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </section>

            {loading ? <LoadingBlock label="جار تحميل بيانات المستخدم..." /> : null}
            {error ? <ErrorBanner message={error} /> : null}
            {!loading && !error && !record ? (
              <EmptyState title="المستخدم غير موجود" description="تعذر العثور على بيانات هذا المستخدم أو لم يعد متاحًا." />
            ) : null}

            {!loading && !error && record ? (
              <>
                {activeTab === "overview" ? (
                  <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
                    <div className="glass-panel p-6">
                      <h2 className="text-2xl font-black text-white">بيانات الحساب</h2>
                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <InfoCard label="الاسم الكامل" value={record.name} />
                        <InfoCard label="اسم المستخدم" value={record.username} />
                        <InfoCard label="الرقم الوظيفي" value={record.employeeNumber || "غير محدد"} />
                        <InfoCard label="الدور" value={record.role} />
                        <InfoCard label="البريد" value={record.email || "غير محدد"} />
                        <InfoCard label="الهاتف" value={record.phone || "غير محدد"} />
                        <InfoCard label="الوظيفة" value={record.jobTitle || "غير محدد"} />
                        <InfoCard label="القسم" value={record.department || "غير محدد"} />
                        <InfoCard label="الفرع" value={record.branch || "غير محدد"} />
                        <InfoCard label="الحالة" value={record.accountStatus || "غير محدد"} />
                        <InfoCard label="آخر دخول" value={formatDate(record.lastLoginAt)} />
                        <InfoCard label="تاريخ الإنشاء" value={formatDate(record.createdAt)} />
                      </div>
                    </div>

                    <div className="space-y-5">
                      <div className="glass-panel p-6">
                        <h2 className="text-2xl font-black text-white">ملخص الصلاحيات</h2>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <InfoCard label="عدد الوحدات" value={String(record.permissionsSummary?.modulesCount ?? 0)} />
                          <InfoCard label="الوحدات المقروءة" value={String(record.permissionsSummary?.readableCount ?? 0)} />
                        </div>
                        {record.permissionsSummary?.readableModules?.length ? (
                          <div className="mt-4 flex flex-wrap gap-2">
                            {record.permissionsSummary.readableModules.map((module) => (
                              <span key={module} className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-bold text-cyan-200">
                                {module}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-4 text-sm text-[var(--muted)]">لا توجد وحدات مقروءة مسجلة لهذا الحساب.</p>
                        )}
                      </div>

                      <div className="glass-panel p-6">
                        <h2 className="text-2xl font-black text-white">آخر نشاط</h2>
                        {(record.recentActivity ?? []).length === 0 ? (
                          <p className="mt-4 text-sm text-[var(--muted)]">لا يوجد نشاط حديث</p>
                        ) : (
                          <div className="mt-4 space-y-3">
                            {(record.recentActivity ?? []).slice(0, 5).map((entry) => (
                              <div key={entry.id} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "لا يوجد وصف إضافي"}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                ) : null}

                {activeTab === "permissions" ? (
                  <section className="glass-panel p-6">
                    <h2 className="text-2xl font-black text-white">الصلاحيات</h2>
                    <p className="mt-3 leading-8 text-[var(--muted)]">
                      تعديل الصلاحيات في المرحلة التالية. في هذه المرحلة يتم عرض الصلاحيات الحالية للقراءة فقط.
                    </p>
                    {(record.permissions ?? []).length === 0 ? (
                      <EmptyState title="لا توجد صلاحيات مسجلة" description="لم يتم العثور على صلاحيات مخصصة لهذا الحساب." />
                    ) : (
                      <div className="mt-5 overflow-x-auto">
                        <table className="w-full min-w-[900px] text-right">
                          <thead>
                            <tr className="border-b border-[var(--border-color)] text-xs text-[var(--muted)]">
                              {["الوحدة", "عرض", "إضافة", "تعديل", "حذف", "اعتماد", "تصدير"].map((head) => (
                                <th key={head} className="px-4 py-3 font-black">
                                  {head}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(record.permissions ?? []).map((permission) => (
                              <tr key={permission.id} className="border-b border-[var(--border-color)]/70">
                                <td className="px-4 py-4 font-bold text-white">{permission.module}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canRead)}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canCreate)}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canUpdate)}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canDelete)}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canApprove)}</td>
                                <td className="px-4 py-4">{renderBooleanBadge(permission.canExport)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ) : null}

                {activeTab === "activity" ? (
                  <section className="glass-panel p-6">
                    <h2 className="text-2xl font-black text-white">آخر 20 نشاط</h2>
                    {(record.recentActivity ?? []).length === 0 ? (
                      <EmptyState title="لا يوجد نشاط حديث" description="لم يتم العثور على عمليات حديثة لهذا المستخدم." />
                    ) : (
                      <div className="mt-5 space-y-3">
                        {(record.recentActivity ?? []).map((entry) => (
                          <article key={entry.id} className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "لا يوجد وصف إضافي"}</p>
                              </div>
                              <div className="text-left text-xs text-[var(--muted)]">{formatDate(entry.createdAt)}</div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                ) : null}

                {activeTab === "allowances" ? (
                  <section className="glass-panel p-8">
                    <h2 className="text-2xl font-black text-white">مبالغ الموظف</h2>
                    <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                      سيتم في المرحلة الرابعة تسجيل المبالغ التي يستلمها الموظفون من الإدارة مع الخصوصية والملخص الشهري.
                    </p>
                  </section>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </ProtectedPage>
  );
}

function PermissionDeniedCard() {
  return (
    <section className="glass-panel p-8">
      <p className="text-sm font-bold text-amber-300">وصول غير مسموح</p>
      <h1 className="mt-3 text-3xl font-black text-white">ليس لديك صلاحية للوصول إلى إدارة المستخدمين.</h1>
      <p className="mt-3 max-w-3xl leading-8 text-[var(--muted)]">
        هذه الصفحة متاحة فقط للمخولين بإدارة المستخدمين أو متابعة الحسابات الإدارية داخل النظام.
      </p>
    </section>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black text-white">{value}</p>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-4 text-sm text-rose-200">
      {message}
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) {
    return "غير محدد";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "غير محدد";
  }

  return date.toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function renderBooleanBadge(value?: boolean) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${
        value
          ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
          : "border border-white/10 bg-white/5 text-slate-400"
      }`}
    >
      {value ? "نعم" : "لا"}
    </span>
  );
}

const backLinkClassName =
  "inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-bold text-[var(--text-primary)]";
