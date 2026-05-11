"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAuditLogEntries, fetchUserDetails } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuditLogEntry } from "@/types/audit";
import { USER_ROLES, type AppUser } from "@/types/auth";

type UsersApiResponse = {
  data: AppUserSummary[];
  meta?: {
    limit?: number;
    count?: number;
    stats?: {
      totalUsers?: number;
      activeUsers?: number;
      suspendedUsers?: number;
      pendingUsers?: number;
      temporarilyLockedUsers?: number;
      rolesCount?: number;
    };
  };
};

type AppUserSummary = AppUser & {
  permissionsSummary?: {
    modulesCount: number;
    readableModules: string[];
    readableCount: number;
  };
};

type UserDetailPayload = AppUserSummary & {
  recentActivity?: AuditLogEntry[];
};

type AuditPayload = {
  data?: AuditLogEntry[];
};

type UsersTabId = "users" | "roles" | "templates" | "allowances" | "activity";

const tabs: Array<{ id: UsersTabId; label: string }> = [
  { id: "users", label: "المستخدمون" },
  { id: "roles", label: "الأدوار" },
  { id: "templates", label: "قوالب الصلاحيات" },
  { id: "allowances", label: "مبالغ الموظفين" },
  { id: "activity", label: "سجل النشاط" },
];

const staticRoles = [
  "مالك النظام",
  "مدير النظام",
  "نائب المدير",
  "محاسب",
  "صيدلي",
  "موظف استقبال / إداري مرضى",
  "مراقب / عرض فقط",
  "موزع السلات الغذائية / التاجر",
  "مسؤول مرفقات",
  "مسؤول تقارير",
  "مستخدم مخصص",
];

const permissionTemplates = [
  "صيدلي",
  "محاسب",
  "إداري مرضى",
  "موزع سلات",
  "مراقب",
  "مستخدم مخصص",
];

const elevatedRoles = new Set<string>([USER_ROLES[0], USER_ROLES[1], USER_ROLES[2]]);

export default function UsersManagementPage() {
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<UsersTabId>("users");
  const [users, setUsers] = useState<AppUserSummary[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    pendingUsers: 0,
    temporarilyLockedUsers: 0,
    rolesCount: 0,
  });
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [activityEntries, setActivityEntries] = useState<AuditLogEntry[]>([]);

  const debouncedSearch = useDebouncedValue(search, 260);
  const canViewUsers = !!user && (canUserPerform(user, "employees", "read") || canUserPerform(user, "employees", "update") || elevatedRoles.has(user.role));

  useEffect(() => {
    if (!canViewUsers) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    const loadUsers = async () => {
      setLoadingUsers(true);
      setUsersError("");

      try {
        const params = new URLSearchParams();
        if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
        if (roleFilter) params.set("role", roleFilter);
        if (statusFilter) params.set("status", statusFilter);
        params.set("take", "80");

        const response = await fetch(`/api/users?${params.toString()}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json; charset=utf-8",
          },
        });

        const payload = (await response.json()) as UsersApiResponse & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || "تعذر تحميل المستخدمين.");
        }

        if (!active) {
          return;
        }

        setUsers(Array.isArray(payload.data) ? payload.data : []);
        setStats({
          totalUsers: payload.meta?.stats?.totalUsers ?? 0,
          activeUsers: payload.meta?.stats?.activeUsers ?? 0,
          suspendedUsers: payload.meta?.stats?.suspendedUsers ?? 0,
          pendingUsers: payload.meta?.stats?.pendingUsers ?? 0,
          temporarilyLockedUsers: payload.meta?.stats?.temporarilyLockedUsers ?? 0,
          rolesCount: payload.meta?.stats?.rolesCount ?? 0,
        });
      } catch (error) {
        if (!active || controller.signal.aborted) {
          return;
        }
        setUsers([]);
        setUsersError(error instanceof Error ? error.message : "تعذر تحميل المستخدمين.");
      } finally {
        if (active) {
          setLoadingUsers(false);
        }
      }
    };

    void loadUsers();

    return () => {
      active = false;
      controller.abort();
    };
  }, [canViewUsers, debouncedSearch, roleFilter, statusFilter]);

  useEffect(() => {
    if (!selectedUserId || !canViewUsers) {
      setSelectedUser(null);
      setDetailError("");
      setDetailLoading(false);
      return;
    }

    let active = true;
    setDetailLoading(true);
    setDetailError("");

    void fetchUserDetails<UserDetailPayload>(selectedUserId)
      .then((payload) => {
        if (!active) {
          return;
        }
        setSelectedUser(payload);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setDetailError(error instanceof Error ? error.message : "تعذر تحميل تفاصيل المستخدم.");
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [canViewUsers, selectedUserId]);

  useEffect(() => {
    if (!canViewUsers || activeTab !== "activity") {
      return;
    }

    let active = true;
    setActivityLoading(true);
    setActivityError("");

    void fetchAuditLogEntries<AuditPayload>({ limit: 20 })
      .then((payload) => {
        if (!active) {
          return;
        }
        setActivityEntries(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch((error) => {
        if (!active) {
          return;
        }
        setActivityEntries([]);
        setActivityError(error instanceof Error ? error.message : "تعذر تحميل سجل النشاط.");
      })
      .finally(() => {
        if (active) {
          setActivityLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, canViewUsers]);

  const roleOptions = useMemo(
    () => Array.from(new Set(users.map((item) => item.role).filter(Boolean))).sort(),
    [users],
  );
  const statusOptions = useMemo(
    () => Array.from(new Set(users.map((item) => item.accountStatus).filter(Boolean))).sort(),
    [users],
  );

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        {!canViewUsers ? (
          <PermissionDeniedCard />
        ) : (
          <>
            <section className="hero-panel p-6 lg:p-8">
              <p className="text-sm font-bold text-[var(--accent-strong)]">إدارة المستخدمين والصلاحيات</p>
              <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-4xl">
                  <h1 className="text-3xl font-black md:text-5xl">وحدة المستخدمين والحسابات التشغيلية</h1>
                  <p className="mt-4 leading-8 text-[var(--muted)]">
                    لوحة منظمة لمتابعة المستخدمين الحاليين، حالات الحسابات، الأدوار، وسجل النشاط، مع تفاصيل آمنة لكل حساب بدون كشف أي أسرار.
                  </p>
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
              <StatCard title="إجمالي المستخدمين" value={String(stats.totalUsers)} />
              <StatCard title="النشطون" value={String(stats.activeUsers)} />
              <StatCard title="الموقوفون" value={String(stats.suspendedUsers)} />
              <StatCard title="بانتظار التفعيل" value={String(stats.pendingUsers)} />
              <StatCard title="المقفلون مؤقتًا" value={String(stats.temporarilyLockedUsers)} />
              <StatCard title="عدد الأدوار" value={String(stats.rolesCount)} />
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

            {activeTab === "users" ? (
              <>
                <section className="glass-panel p-6">
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <Field label="بحث عام">
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="ابحث بالاسم أو اسم المستخدم أو البريد أو الهاتف"
                        className={fieldClassName}
                      />
                    </Field>
                    <Field label="الدور">
                      <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className={fieldClassName}>
                        <option value="">كل الأدوار</option>
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="الحالة">
                      <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={fieldClassName}>
                        <option value="">كل الحالات</option>
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="النتيجة الحالية">
                      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)]">
                        {loadingUsers ? "جار التحميل..." : `${users.length} مستخدم`}
                      </div>
                    </Field>
                  </div>
                </section>

                <section className="glass-panel p-6">
                  {loadingUsers ? <LoadingBlock label="جار تحميل المستخدمين..." /> : null}
                  {usersError ? <ErrorBanner message={usersError} /> : null}
                  {!loadingUsers && !usersError && users.length === 0 ? (
                    <EmptyState title="لا يوجد مستخدمون" description="لم يتم العثور على مستخدمين يطابقون البحث أو الفلاتر الحالية." />
                  ) : null}

                  {!loadingUsers && !usersError && users.length > 0 ? (
                    <>
                      <div className="hidden xl:block overflow-x-auto">
                        <table className="w-full min-w-[1100px] text-right">
                          <thead>
                            <tr className="border-b border-[var(--border-color)] text-xs text-[var(--muted)]">
                              {["المستخدم", "التواصل", "الدور", "القسم / الوظيفة", "الحالة", "آخر دخول", "إجراءات"].map((head) => (
                                <th key={head} className="px-4 py-3 font-black">
                                  {head}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {users.map((item) => (
                              <tr
                                key={item.id}
                                onClick={() => setSelectedUserId(item.id)}
                                className="cursor-pointer border-b border-[var(--border-color)]/70 transition hover:bg-white/5"
                              >
                                <td className="px-4 py-4">
                                  <div>
                                    <p className="font-black text-white">{item.name}</p>
                                    <p className="mt-1 text-xs text-[var(--muted)]">{item.username}</p>
                                  </div>
                                </td>
                                <td className="px-4 py-4 text-sm text-[var(--text-primary)]">
                                  <p>{item.email || "غير محدد"}</p>
                                  <p className="mt-1 text-[var(--muted)]">{item.phone || "غير محدد"}</p>
                                </td>
                                <td className="px-4 py-4">
                                  <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-bold text-cyan-200">
                                    {item.role}
                                  </span>
                                </td>
                                <td className="px-4 py-4 text-sm text-[var(--text-primary)]">
                                  <p>{item.jobTitle || "غير محدد"}</p>
                                  <p className="mt-1 text-[var(--muted)]">{item.department || item.branch || "غير محدد"}</p>
                                </td>
                                <td className="px-4 py-4">
                                  <StatusBadge status={item.accountStatus} />
                                </td>
                                <td className="px-4 py-4 text-sm text-[var(--muted)]">{formatDate(item.lastLoginAt)}</td>
                                <td className="px-4 py-4" onClick={(event) => event.stopPropagation()}>
                                  <div className="flex flex-wrap gap-2">
                                    <button type="button" onClick={() => setSelectedUserId(item.id)} className={actionButtonClassName}>
                                      فتح التفاصيل
                                    </button>
                                    <Link href={`/users/${item.id}`} className={secondaryActionLinkClassName}>
                                      فتح الصفحة الكاملة
                                    </Link>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid gap-4 xl:hidden">
                        {users.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedUserId(item.id)}
                            className="w-full rounded-[1.6rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5 text-right transition hover:border-[var(--accent)]/35"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-black text-white">{item.name}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">@{item.username}</p>
                              </div>
                              <StatusBadge status={item.accountStatus} />
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <MobileInfo label="الدور" value={item.role} />
                              <MobileInfo label="التواصل" value={item.email || item.phone || "غير محدد"} />
                              <MobileInfo label="الوظيفة" value={item.jobTitle || "غير محدد"} />
                              <MobileInfo label="آخر دخول" value={formatDate(item.lastLoginAt)} />
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <span className={actionButtonClassName}>فتح التفاصيل</span>
                              <Link href={`/users/${item.id}`} className={secondaryActionLinkClassName} onClick={(event) => event.stopPropagation()}>
                                فتح الصفحة الكاملة
                              </Link>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                </section>
              </>
            ) : null}

            {activeTab === "roles" ? (
              <InfoTabCard
                title="الأدوار الحالية"
                description="إدارة الأدوار ستُفعّل في المرحلة الثانية."
                items={roleOptions.length > 0 ? roleOptions : staticRoles}
              />
            ) : null}

            {activeTab === "templates" ? (
              <InfoTabCard
                title="قوالب الصلاحيات"
                description="قوالب الصلاحيات ستُفعّل في المرحلة الثانية."
                items={permissionTemplates}
              />
            ) : null}

            {activeTab === "allowances" ? (
              <section className="glass-panel p-8">
                <h2 className="text-2xl font-black text-white">مبالغ الموظفين / الاستلامات الشهرية</h2>
                <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                  سيتم في المرحلة الرابعة تسجيل المبالغ التي يستلمها الموظفون من الإدارة مع الخصوصية والملخص الشهري.
                </p>
              </section>
            ) : null}

            {activeTab === "activity" ? (
              <section className="glass-panel p-6">
                <div className="mb-5">
                  <h2 className="text-2xl font-black text-white">سجل النشاط</h2>
                  <p className="mt-2 text-sm leading-7 text-[var(--muted)]">آخر العمليات العامة المتاحة من سجل التدقيق داخل النظام.</p>
                </div>
                {activityLoading ? <LoadingBlock label="جار تحميل سجل النشاط..." /> : null}
                {activityError ? <ErrorBanner message={activityError} /> : null}
                {!activityLoading && !activityError && activityEntries.length === 0 ? (
                  <EmptyState title="لا يوجد نشاط حديث" description="لم يتم العثور على نشاط حديث يمكن عرضه الآن." />
                ) : null}
                {!activityLoading && !activityError && activityEntries.length > 0 ? (
                  <div className="space-y-3">
                    {activityEntries.map((entry) => (
                      <article key={entry.id} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-black text-white">{entry.actorName}</p>
                            <p className="mt-1 text-sm text-[var(--muted)]">{entry.action} · {entry.module}</p>
                            <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "لا يوجد وصف إضافي"}</p>
                          </div>
                          <div className="text-left text-xs text-[var(--muted)]">{formatDate(entry.createdAt)}</div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>

      {selectedUserId ? (
        <UserSidePanel
          user={selectedUser}
          loading={detailLoading}
          error={detailError}
          onClose={() => setSelectedUserId(null)}
        />
      ) : null}
    </ProtectedPage>
  );
}

function UserSidePanel({
  user,
  loading,
  error,
  onClose,
}: {
  user: UserDetailPayload | null;
  loading: boolean;
  error: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm">
      <button type="button" aria-label="إغلاق" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" />
      <aside className="absolute left-0 top-0 h-full w-full max-w-xl overflow-y-auto border-r border-white/10 bg-[linear-gradient(180deg,#06111d_0%,#0d1b2c_100%)] p-6 shadow-[0_24px_80px_rgba(2,6,23,0.65)]">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--accent-strong)]">تفاصيل المستخدم</p>
            <h2 className="mt-2 text-2xl font-black text-white">{user?.name || "جار التحميل..."}</h2>
          </div>
          <button type="button" onClick={onClose} className={secondaryActionButtonClassName}>
            إغلاق
          </button>
        </div>

        {loading ? <LoadingBlock label="جار تحميل تفاصيل المستخدم..." /> : null}
        {error ? <ErrorBanner message={error} /> : null}
        {!loading && !error && !user ? (
          <EmptyState title="لا توجد تفاصيل" description="تعذر العثور على بيانات هذا المستخدم." />
        ) : null}

        {!loading && !error && user ? (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2">
              <SideInfo label="الاسم" value={user.name} />
              <SideInfo label="اسم المستخدم" value={user.username} />
              <SideInfo label="البريد" value={user.email || "غير محدد"} />
              <SideInfo label="الهاتف" value={user.phone || "غير محدد"} />
              <SideInfo label="الدور" value={user.role} />
              <SideInfo label="الحالة" value={user.accountStatus} />
              <SideInfo label="الوظيفة" value={user.jobTitle || "غير محدد"} />
              <SideInfo label="القسم" value={user.department || user.branch || "غير محدد"} />
              <SideInfo label="آخر دخول" value={formatDate(user.lastLoginAt)} />
              <SideInfo label="تاريخ الإنشاء" value={formatDate(user.createdAt)} />
            </div>

            <section className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <p className="text-sm font-bold text-[var(--muted)]">ملخص الوحدات والصلاحيات</p>
              <p className="mt-2 text-sm text-[var(--text-primary)]">
                {user.permissionsSummary?.readableCount
                  ? `${user.permissionsSummary.readableCount} وحدة قابلة للقراءة`
                  : "لا توجد وحدات مقروءة مسجلة"}
              </p>
              {user.permissionsSummary?.readableModules?.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {user.permissionsSummary.readableModules.slice(0, 8).map((module) => (
                    <span key={module} className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-bold text-cyan-200">
                      {module}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <p className="text-sm font-bold text-[var(--muted)]">آخر نشاط</p>
              {(user.recentActivity ?? []).length === 0 ? (
                <p className="mt-3 text-sm text-[var(--muted)]">لا يوجد نشاط حديث</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {(user.recentActivity ?? []).slice(0, 6).map((entry) => (
                    <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                      <p className="font-bold text-white">{entry.action}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                      <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "لا يوجد وصف إضافي"}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-wrap gap-3">
              <Link href={`/users/${user.id}`} className={primaryActionLinkClassName}>
                فتح الصفحة الكاملة
              </Link>
              <button type="button" disabled className="cursor-not-allowed rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-bold text-slate-400">
                التعديل سيتفعّل في المرحلة التالية
              </button>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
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

function InfoTabCard({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <section className="glass-panel p-6">
      <h2 className="text-2xl font-black text-white">{title}</h2>
      <p className="mt-3 leading-8 text-[var(--muted)]">{description}</p>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <div key={item} className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <p className="font-bold text-white">{item}</p>
            <p className="mt-2 text-sm text-[var(--muted)]">عرض تمهيدي للمرحلة الحالية.</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="space-y-2">
      <span className="block text-sm font-bold text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

function SideInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-sm font-black text-white">{value}</p>
    </div>
  );
}

function MobileInfo({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-sm font-bold text-white">{value}</p>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <article className="glass-panel p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <h2 className="mt-3 text-3xl font-black text-white">{value}</h2>
    </article>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-4 text-sm text-rose-200">
      {message}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = status.includes("نش")
    ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
    : status.includes("موقوف")
      ? "border-rose-400/20 bg-rose-400/10 text-rose-200"
      : "border-amber-400/20 bg-amber-400/10 text-amber-200";

  return <span className={`rounded-full border px-3 py-1 text-xs font-bold ${tone}`}>{status || "غير محدد"}</span>;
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

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60";
const actionButtonClassName =
  "inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)]";
const secondaryActionButtonClassName =
  "rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)]";
const secondaryActionLinkClassName =
  "inline-flex items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-2 text-sm font-bold text-[var(--text-primary)]";
const primaryActionLinkClassName =
  "inline-flex items-center justify-center rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-black text-slate-950 shadow-[0_16px_30px_var(--accent-ring)]";
