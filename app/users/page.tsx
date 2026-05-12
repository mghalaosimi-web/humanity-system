"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import ProtectedPage from "@/components/layout/protected-page";
import EmployeeAllowanceModal from "@/components/users/employee-allowance-modal";
import PermissionCard from "@/components/users/permission-card";
import UserCreateWizard from "@/components/users/user-create-wizard";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  createRole,
  disableRole,
  duplicateRole,
  fetchEmployeeAllowances,
  fetchEmployeeAllowanceSummary,
  fetchAuditLogEntries,
  fetchPermissionCatalog,
  fetchPermissionTemplates,
  fetchRoles,
  fetchUserDetails,
  updateRole,
} from "@/lib/api-client";
import { getEmployeeAllowanceSourceLabel } from "@/lib/employee-allowances";
import { OWNER_ROLE, MANAGER_ROLE } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuditLogEntry } from "@/types/audit";
import type { AppUser } from "@/types/auth";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";

type UsersApiResponse = {
  data: AppUserSummary[];
  meta?: {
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
  effectivePermissionKeys?: string[];
  rolePermissionKeys?: string[];
  roleDefinition?: {
    id: string;
    name: string;
    description: string;
    isProtected: boolean;
    isActive: boolean;
  } | null;
  userOverride?: {
    grants: string[];
    revokes: string[];
    updatedAt: string;
  } | null;
};

type AuditPayload = { data?: AuditLogEntry[] };

type RoleRecord = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  isProtected: boolean;
  usersCount: number;
  permissionsCount: number;
  permissionKeys: string[];
};

type PermissionCatalogModule = {
  key: string;
  label: string;
  description: string;
  permissions: Array<{
    key: string;
    label: string;
    description: string;
    kind: "core" | "special";
  }>;
};

type PermissionTemplate = {
  id: string;
  name: string;
  description: string;
  permissionKeys: string[];
  modules?: string[];
  highlightedPermissions?: string[];
};

type UsersTabId = "users" | "roles" | "templates" | "allowances" | "activity";

type AllowancesSummary = {
  month: number;
  year: number;
  totalAmount: number;
  recordsCount: number;
  employeesCount: number;
  maxAmount: number;
  latestRecord: EmployeeAllowanceRecord | null;
  byEmployee: Array<{
    employeeId: number;
    employeeName: string;
    totalAmount: number;
    recordsCount: number;
  }>;
};

type RoleEditorState = {
  mode: "create" | "edit" | "duplicate";
  roleId?: string;
  name: string;
  description: string;
  selectedKeys: string[];
  sourceName?: string;
};

const tabs: Array<{ id: UsersTabId; label: string }> = [
  { id: "users", label: "المستخدمون" },
  { id: "roles", label: "الأدوار" },
  { id: "templates", label: "قوالب الصلاحيات" },
  { id: "allowances", label: "مبالغ الموظفين" },
  { id: "activity", label: "سجل النشاط" },
];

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
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState("");
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([]);
  const [templates, setTemplates] = useState<PermissionTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState("");
  const [roleEditor, setRoleEditor] = useState<RoleEditorState | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState("");
  const [isCreateWizardOpen, setIsCreateWizardOpen] = useState(false);
  const [allowances, setAllowances] = useState<EmployeeAllowanceRecord[]>([]);
  const [allowancesSummary, setAllowancesSummary] = useState<AllowancesSummary | null>(null);
  const [allowancesLoading, setAllowancesLoading] = useState(false);
  const [allowancesError, setAllowancesError] = useState("");
  const [allowancesMonth, setAllowancesMonth] = useState(String(new Date().getMonth() + 1));
  const [allowancesYear, setAllowancesYear] = useState(String(new Date().getFullYear()));
  const [allowancesEmployeeFilter, setAllowancesEmployeeFilter] = useState("");
  const [allowancesSourceFilter, setAllowancesSourceFilter] = useState("");
  const [allowancesSearch, setAllowancesSearch] = useState("");
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);

  const debouncedSearch = useDebouncedValue(search, 260);
  const permissionKeys = user?.permissionKeys ?? user?.mobilePermissions ?? [];
  const canReadUsersTab =
    !!user &&
    (permissionKeys.includes("users.view") ||
      permissionKeys.includes("users.managePermissions") ||
      permissionKeys.includes("roles.view") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canViewAllAllowances =
    !!user &&
    (permissionKeys.includes("employeeAllowances.viewAll") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canAccessUsersPage = canReadUsersTab || canViewAllAllowances;
  const canManageRoles =
    !!user &&
    (permissionKeys.includes("roles.edit") ||
      permissionKeys.includes("roles.create") ||
      permissionKeys.includes("roles.duplicate") ||
      permissionKeys.includes("roles.delete") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canCreateAllowanceForEmployee =
    !!user &&
    (permissionKeys.includes("employeeAllowances.createForEmployee") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);

  useEffect(() => {
    if (!canReadUsersTab) {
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
  }, [canReadUsersTab, debouncedSearch, roleFilter, statusFilter]);

  useEffect(() => {
    if (!selectedUserId || !canReadUsersTab) {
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
        if (!active) return;
        setSelectedUser(payload);
      })
      .catch((error) => {
        if (!active) return;
        setDetailError(error instanceof Error ? error.message : "تعذر تحميل تفاصيل المستخدم.");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canReadUsersTab, selectedUserId]);

  useEffect(() => {
    if (!canReadUsersTab || activeTab !== "activity") {
      return;
    }
    let active = true;
    setActivityLoading(true);
    setActivityError("");

    void fetchAuditLogEntries<AuditPayload>({ limit: 20 })
      .then((payload) => {
        if (!active) return;
        setActivityEntries(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch((error) => {
        if (!active) return;
        setActivityEntries([]);
        setActivityError(error instanceof Error ? error.message : "تعذر تحميل سجل النشاط.");
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, canReadUsersTab]);

  useEffect(() => {
    if (!canReadUsersTab || !["roles", "templates"].includes(activeTab)) {
      return;
    }

    let active = true;
    setRolesLoading(true);
    setTemplatesLoading(true);
    setRolesError("");
    setTemplatesError("");

    Promise.all([
      fetchRoles<RoleRecord[]>(),
      fetchPermissionCatalog<PermissionCatalogModule[]>(),
      fetchPermissionTemplates<PermissionTemplate[]>(),
    ])
      .then(([rolesPayload, catalogPayload, templatesPayload]) => {
        if (!active) return;
        setRoles(Array.isArray(rolesPayload) ? rolesPayload : []);
        setCatalog(Array.isArray(catalogPayload) ? catalogPayload : []);
        setTemplates(Array.isArray(templatesPayload) ? templatesPayload : []);
      })
      .catch((error) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : "تعذر تحميل بيانات الأدوار.";
        setRolesError(message);
        setTemplatesError(message);
      })
      .finally(() => {
        if (active) {
          setRolesLoading(false);
          setTemplatesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, canReadUsersTab]);

  useEffect(() => {
    if (!canAccessUsersPage || activeTab !== "allowances" || !canViewAllAllowances) {
      return;
    }

    let active = true;
    setAllowancesLoading(true);
    setAllowancesError("");

    Promise.all([
      fetchEmployeeAllowances({
        month: allowancesMonth,
        year: allowancesYear,
        employeeId: allowancesEmployeeFilter || undefined,
        sourceType: allowancesSourceFilter || undefined,
        q: allowancesSearch || undefined,
      }),
      fetchEmployeeAllowanceSummary<AllowancesSummary>({
        month: allowancesMonth,
        year: allowancesYear,
      }),
    ])
      .then(([records, summary]) => {
        if (!active) return;
        setAllowances(records);
        setAllowancesSummary(summary);
      })
      .catch((error) => {
        if (!active) return;
        setAllowances([]);
        setAllowancesSummary(null);
        setAllowancesError(error instanceof Error ? error.message : "تعذر تحميل مبالغ الموظفين.");
      })
      .finally(() => {
        if (active) {
          setAllowancesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    activeTab,
    allowancesEmployeeFilter,
    allowancesMonth,
    allowancesSearch,
    allowancesSourceFilter,
    allowancesYear,
    canViewAllAllowances,
    canAccessUsersPage,
  ]);

  useEffect(() => {
    if (!canReadUsersTab && canViewAllAllowances && activeTab !== "allowances") {
      setActiveTab("allowances");
    }
  }, [activeTab, canReadUsersTab, canViewAllAllowances]);

  const roleOptions = useMemo(
    () => Array.from(new Set(users.map((item) => item.role).filter(Boolean))).sort(),
    [users],
  );
  const statusOptions = useMemo(
    () => Array.from(new Set(users.map((item) => item.accountStatus).filter(Boolean))).sort(),
    [users],
  );
  const availableTabs = canReadUsersTab ? tabs : tabs.filter((tab) => tab.id === "allowances");

  const openCreateRole = () =>
    setRoleEditor({
      mode: "create",
      name: "",
      description: "",
      selectedKeys: ["dashboard.view"],
    });

  const openEditRole = (role: RoleRecord) =>
    setRoleEditor({
      mode: "edit",
      roleId: role.id,
      name: role.name,
      description: role.description,
      selectedKeys: role.permissionKeys,
      sourceName: role.name,
    });

  const openDuplicateRole = (role: RoleRecord) =>
    setRoleEditor({
      mode: "duplicate",
      roleId: role.id,
      name: `${role.name} - نسخة`,
      description: role.description,
      selectedKeys: role.permissionKeys,
      sourceName: role.name,
    });

  const submitRoleEditor = async () => {
    if (!roleEditor) return;
    setRoleSaving(true);
    setRoleFeedback("");

    try {
      const payload = {
        name: roleEditor.name,
        description: roleEditor.description,
        permissionKeys: roleEditor.selectedKeys,
        isActive: true,
      };

      if (roleEditor.mode === "create") {
        await createRole<RoleRecord>(payload);
        setRoleFeedback("تم إنشاء الدور بنجاح.");
      } else if (roleEditor.mode === "duplicate" && roleEditor.roleId) {
        await duplicateRole<RoleRecord>(roleEditor.roleId, payload);
        setRoleFeedback("تم نسخ الدور بنجاح.");
      } else if (roleEditor.mode === "edit" && roleEditor.roleId) {
        await updateRole<RoleRecord>(roleEditor.roleId, payload);
        setRoleFeedback("تم تحديث الدور بنجاح.");
      }

      const refreshedRoles = await fetchRoles<RoleRecord[]>();
      setRoles(Array.isArray(refreshedRoles) ? refreshedRoles : []);
      setRoleEditor(null);
    } catch (error) {
      setRoleFeedback(error instanceof Error ? error.message : "تعذر حفظ الدور.");
    } finally {
      setRoleSaving(false);
    }
  };

  const handleDisableRole = async (role: RoleRecord) => {
    setRoleFeedback("");
    try {
      await disableRole<RoleRecord>(role.id);
      const refreshedRoles = await fetchRoles<RoleRecord[]>();
      setRoles(Array.isArray(refreshedRoles) ? refreshedRoles : []);
      setRoleFeedback(`تم تعطيل الدور ${role.name}.`);
    } catch (error) {
      setRoleFeedback(error instanceof Error ? error.message : "تعذر تعطيل الدور.");
    }
  };

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        {!canAccessUsersPage ? (
          <PermissionDeniedCard />
        ) : (
          <>
            <section className="hero-panel p-6 lg:p-8">
              <p className="text-sm font-bold text-[var(--accent-strong)]">إدارة المستخدمين والصلاحيات</p>
              <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-4xl">
                  <h1 className="text-3xl font-black md:text-5xl">وحدة المستخدمين والحسابات التشغيلية</h1>
                  <p className="mt-4 leading-8 text-[var(--muted)]">
                    لوحة موحدة للمستخدمين والأدوار وقوالب الصلاحيات وسجل النشاط، مع تخصيصات
                    فردية فوق الدور وحماية الأدوار الحساسة.
                  </p>
                </div>
                {permissionKeys.includes("users.create") || user?.role === OWNER_ROLE || user?.role === MANAGER_ROLE ? (
                  <button type="button" onClick={() => setIsCreateWizardOpen(true)} className={primaryButtonClassName}>
                    إضافة مستخدم
                  </button>
                ) : null}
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
                {availableTabs.map((tab) => (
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
                      <div className="hidden overflow-x-auto xl:block">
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
                                <p className="mt-1 text-xs text-[var(--muted)]">{item.username}</p>
                              </div>
                              <StatusBadge status={item.accountStatus} />
                            </div>
                            <div className="mt-4 grid gap-2 text-sm text-[var(--text-primary)]">
                              <p>{item.email || item.phone || "غير محدد"}</p>
                              <p>{item.role}</p>
                              <p>{item.jobTitle || item.department || "غير محدد"}</p>
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <span className={actionButtonClassName}>فتح التفاصيل</span>
                              <span className={secondaryActionLinkClassName}>فتح الصفحة الكاملة</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                </section>

                <UserSidePanel
                  open={selectedUserId !== null}
                  onClose={() => setSelectedUserId(null)}
                  loading={detailLoading}
                  error={detailError}
                  userRecord={selectedUser}
                />
              </>
            ) : null}

            {activeTab === "roles" ? (
              <section className="space-y-5">
                <div className="glass-panel p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white">الأدوار</h2>
                      <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                        إدارة الأدوار وقواعدها الأساسية مع نسخ الدور وتعديل صلاحياته وتعطيله عند
                        عدم وجود مستخدمين نشطين عليه.
                      </p>
                    </div>
                    {canManageRoles ? (
                      <button type="button" onClick={openCreateRole} className={primaryButtonClassName}>
                        إضافة دور
                      </button>
                    ) : null}
                  </div>
                  {roleFeedback ? <div className="mt-4 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">{roleFeedback}</div> : null}
                </div>

                {rolesLoading ? <LoadingBlock label="جار تحميل الأدوار..." /> : null}
                {rolesError ? <ErrorBanner message={rolesError} /> : null}
                {!rolesLoading && !rolesError && roles.length === 0 ? (
                  <EmptyState title="لا توجد أدوار" description="لم يتم العثور على أدوار محفوظة في النظام." />
                ) : null}

                {!rolesLoading && !rolesError && roles.length > 0 ? (
                  <div className="grid gap-4 xl:grid-cols-2">
                    {roles.map((role) => (
                      <article key={role.id} className="glass-panel p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xl font-black text-white">{role.name}</h3>
                            <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{role.description}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <RoleStateBadge active={role.isActive} />
                            {role.isProtected ? (
                              <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs font-black text-amber-100">
                                محمي
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                          <MetricMini label="المستخدمون" value={String(role.usersCount)} />
                          <MetricMini label="الصلاحيات" value={String(role.permissionsCount)} />
                          <MetricMini label="الحالة" value={role.isActive ? "نشط" : "معطل"} />
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          <button type="button" onClick={() => openEditRole(role)} className={actionButtonClassName}>
                            عرض
                          </button>
                          {canManageRoles ? (
                            <button type="button" onClick={() => openEditRole(role)} className={actionButtonClassName}>
                              تعديل
                            </button>
                          ) : null}
                          {canManageRoles ? (
                            <button type="button" onClick={() => openDuplicateRole(role)} className={actionButtonClassName}>
                              نسخ الدور
                            </button>
                          ) : null}
                          {canManageRoles ? (
                            <button
                              type="button"
                              onClick={() => void handleDisableRole(role)}
                              disabled={role.isProtected || !role.isActive}
                              className={dangerButtonClassName}
                            >
                              تعطيل الدور
                            </button>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {activeTab === "templates" ? (
              <section className="space-y-5">
                <div className="glass-panel p-6">
                  <h2 className="text-2xl font-black text-white">قوالب الصلاحيات</h2>
                  <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                    قوالب جاهزة يمكن معاينتها أو تطبيقها مباشرة على دور موجود أو استخدامها كنقطة
                    بداية عند إنشاء دور جديد.
                  </p>
                </div>

                {templatesLoading ? <LoadingBlock label="جار تحميل القوالب..." /> : null}
                {templatesError ? <ErrorBanner message={templatesError} /> : null}

                {!templatesLoading && !templatesError ? (
                  <div className="grid gap-4 xl:grid-cols-2">
                    {templates.map((template) => (
                      <article key={template.id} className="glass-panel p-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <h3 className="text-xl font-black text-white">{template.name}</h3>
                            <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{template.description}</p>
                          </div>
                          <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100">
                            {template.permissionKeys.length} صلاحية
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {(template.modules ?? []).map((module) => (
                            <span key={module} className="rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--text-primary)]">
                              {module}
                            </span>
                          ))}
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          {canManageRoles ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRoleEditor({
                                  mode: "create",
                                  name: template.name,
                                  description: template.description,
                                  selectedKeys: template.permissionKeys,
                                  sourceName: template.name,
                                })
                              }
                              className={primaryButtonClassName}
                            >
                              تطبيق على دور
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              setRoleEditor({
                                mode: "create",
                                name: template.name,
                                description: template.description,
                                selectedKeys: template.permissionKeys,
                                sourceName: template.name,
                              })
                            }
                            className={secondaryButtonClassName}
                          >
                            معاينة الصلاحيات
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {activeTab === "allowances" ? (
              <section className="space-y-5">
                {!canViewAllAllowances ? (
                  <section className="glass-panel p-8">
                    <h2 className="text-2xl font-black text-white">مبالغ الموظفين</h2>
                    <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                      ليس لديك صلاحية لعرض سجل مبالغ الموظفين العام.
                    </p>
                  </section>
                ) : (
                  <>
                    <section className="glass-panel p-6">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                          <h2 className="text-2xl font-black text-white">مبالغ الموظفين / الاستلامات الشهرية</h2>
                          <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                            سجل مستقل لمبالغ الموظفين بعيدًا عن مالية المرضى والصيدلية، مع خصوصية كاملة وملخص شهري واضح.
                          </p>
                        </div>
                        {canCreateAllowanceForEmployee ? (
                          <button
                            type="button"
                            onClick={() => setIsAllowanceModalOpen(true)}
                            className={primaryButtonClassName}
                          >
                            تسجيل مبلغ لموظف
                          </button>
                        ) : null}
                      </div>
                    </section>

                    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <StatCard title="إجمالي هذا الشهر" value={formatCurrency(allowancesSummary?.totalAmount ?? 0)} />
                      <StatCard title="الموظفون المسجلون" value={String(allowancesSummary?.employeesCount ?? 0)} />
                      <StatCard title="أكبر مبلغ" value={formatCurrency(allowancesSummary?.maxAmount ?? 0)} />
                      <StatCard
                        title="آخر عملية"
                        value={
                          allowancesSummary?.latestRecord
                            ? allowancesSummary.latestRecord.employeeName || "غير محدد"
                            : "لا يوجد"
                        }
                      />
                    </section>

                    <section className="glass-panel p-6">
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                        <Field label="الشهر">
                          <select value={allowancesMonth} onChange={(event) => setAllowancesMonth(event.target.value)} className={fieldClassName}>
                            {Array.from({ length: 12 }, (_, index) => (
                              <option key={index + 1} value={index + 1}>
                                {index + 1}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="السنة">
                          <input value={allowancesYear} onChange={(event) => setAllowancesYear(event.target.value)} className={fieldClassName} />
                        </Field>
                        <Field label="الموظف">
                          <select value={allowancesEmployeeFilter} onChange={(event) => setAllowancesEmployeeFilter(event.target.value)} className={fieldClassName}>
                            <option value="">كل الموظفين</option>
                            {users.map((employee) => (
                              <option key={employee.id} value={employee.id}>
                                {employee.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="نوع المصدر">
                          <select value={allowancesSourceFilter} onChange={(event) => setAllowancesSourceFilter(event.target.value)} className={fieldClassName}>
                            <option value="">كل الأنواع</option>
                            <option value="manager">من المدير</option>
                            <option value="support">دعم</option>
                            <option value="transport">بدل مواصلات</option>
                            <option value="allowance">بدل / استلام</option>
                            <option value="other">أخرى</option>
                          </select>
                        </Field>
                        <Field label="بحث بالاسم">
                          <input value={allowancesSearch} onChange={(event) => setAllowancesSearch(event.target.value)} className={fieldClassName} placeholder="ابحث باسم الموظف" />
                        </Field>
                      </div>
                    </section>

                    <section className="glass-panel p-6">
                      {allowancesLoading ? <LoadingBlock label="جارٍ تحميل مبالغ الموظفين..." /> : null}
                      {allowancesError ? <ErrorBanner message={allowancesError} /> : null}
                      {!allowancesLoading && !allowancesError && allowances.length === 0 ? (
                        <EmptyState title="لا توجد مبالغ مسجلة" description="لم يتم العثور على سجلات مطابقة للفلاتر الحالية." />
                      ) : null}
                      {!allowancesLoading && !allowancesError && allowances.length > 0 ? (
                        <>
                          <div className="hidden overflow-x-auto xl:block">
                            <table className="w-full min-w-[920px] text-right">
                              <thead className="text-xs text-[var(--muted)]">
                                <tr className="border-b border-[var(--border-color)]">
                                  <th className="px-4 py-3">الموظف</th>
                                  <th className="px-4 py-3">المبلغ</th>
                                  <th className="px-4 py-3">التاريخ</th>
                                  <th className="px-4 py-3">نوع المصدر</th>
                                  <th className="px-4 py-3">الملاحظات</th>
                                  <th className="px-4 py-3">من سجّل العملية</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allowances.map((record) => (
                                  <tr key={record.id} className="border-b border-[var(--border-color)]/60">
                                    <td className="px-4 py-4 font-black text-white">{record.employeeName || `#${record.employeeId}`}</td>
                                    <td className="px-4 py-4 text-sm font-bold text-[var(--accent-strong)]">{formatCurrency(record.amount)}</td>
                                    <td className="px-4 py-4 text-sm text-[var(--text-primary)]">{formatDate(record.receivedAt)}</td>
                                    <td className="px-4 py-4 text-sm text-[var(--text-primary)]">{getEmployeeAllowanceSourceLabel(record.sourceType)}</td>
                                    <td className="px-4 py-4 text-sm text-[var(--muted)]">{record.notes || record.sourceName || "لا توجد ملاحظات"}</td>
                                    <td className="px-4 py-4 text-sm text-[var(--text-primary)]">{record.createdByName || "غير محدد"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="grid gap-4 xl:hidden">
                            {allowances.map((record) => (
                              <article key={record.id} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="font-black text-white">{record.employeeName || `#${record.employeeId}`}</p>
                                    <p className="mt-2 text-sm text-[var(--muted)]">{formatDate(record.receivedAt)}</p>
                                  </div>
                                  <span className="text-sm font-black text-[var(--accent-strong)]">{formatCurrency(record.amount)}</span>
                                </div>
                                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                  <MetricMini label="نوع المصدر" value={getEmployeeAllowanceSourceLabel(record.sourceType)} />
                                  <MetricMini label="من سجّل" value={record.createdByName || "غير محدد"} />
                                </div>
                                <p className="mt-4 text-sm leading-7 text-[var(--muted)]">{record.notes || record.sourceName || "لا توجد ملاحظات"}</p>
                              </article>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </section>
                  </>
                )}
              </section>
            ) : null}

            {activeTab === "activity" ? (
              <section className="glass-panel p-6">
                <h2 className="text-2xl font-black text-white">سجل النشاط</h2>
                {activityLoading ? <LoadingBlock label="جار تحميل سجل النشاط..." /> : null}
                {activityError ? <ErrorBanner message={activityError} /> : null}
                {!activityLoading && !activityError && activityEntries.length === 0 ? (
                  <EmptyState title="لا يوجد نشاط حديث" description="لا توجد عمليات حديثة لعرضها." />
                ) : null}
                {!activityLoading && !activityError && activityEntries.length > 0 ? (
                  <div className="mt-5 space-y-3">
                    {activityEntries.map((entry) => (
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
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>

      {roleEditor ? (
        <RoleEditorModal
          editor={roleEditor}
          setEditor={setRoleEditor}
          catalog={catalog}
          loading={roleSaving}
          feedback={roleFeedback}
          onSubmit={() => void submitRoleEditor()}
        />
      ) : null}

      <UserCreateWizard
        open={isCreateWizardOpen}
        onClose={() => setIsCreateWizardOpen(false)}
        onCreated={(payload) => {
          setIsCreateWizardOpen(false);
          setRoleFeedback(
            payload.meta?.inviteLink
              ? `تم إنشاء المستخدم ${payload.data.name} بنجاح. رابط الدعوة: ${payload.meta.inviteLink}`
              : `تم إنشاء المستخدم ${payload.data.name} بنجاح.`,
          );
          void fetch(`/api/users?take=80`, {
            credentials: "same-origin",
            cache: "no-store",
          })
            .then((response) => response.json())
            .then((result: UsersApiResponse) => {
              setUsers(Array.isArray(result.data) ? result.data : []);
            })
            .catch(() => undefined);
        }}
      />

      <EmployeeAllowanceModal
        key={`users-allowance-${isAllowanceModalOpen ? "open" : "closed"}`}
        open={isAllowanceModalOpen}
        onClose={() => setIsAllowanceModalOpen(false)}
        employees={users.map((item) => ({ id: item.id, name: item.name, role: item.role }))}
        onSaved={(record) => {
          setAllowances((current) => [record, ...current]);
          setAllowancesSummary((current) =>
            current
              ? {
                  ...current,
                  totalAmount: current.totalAmount + record.amount,
                  recordsCount: current.recordsCount + 1,
                  employeesCount: current.byEmployee.some((item) => item.employeeId === record.employeeId)
                    ? current.employeesCount
                    : current.employeesCount + 1,
                  maxAmount: Math.max(current.maxAmount, record.amount),
                  latestRecord: record,
                }
              : current,
          );
        }}
      />
    </ProtectedPage>
  );
}

function UserSidePanel({
  open,
  onClose,
  loading,
  error,
  userRecord,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  error: string;
  userRecord: UserDetailPayload | null;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm">
      <div className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-white">تفاصيل المستخدم</h2>
          <button type="button" onClick={onClose} className={secondaryButtonClassName}>
            إغلاق
          </button>
        </div>

        {loading ? <LoadingBlock label="جار تحميل تفاصيل المستخدم..." /> : null}
        {error ? <ErrorBanner message={error} /> : null}

        {!loading && !error && userRecord ? (
          <div className="mt-6 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <PanelInfo label="الاسم" value={userRecord.name} />
              <PanelInfo label="اسم المستخدم" value={userRecord.username} />
              <PanelInfo label="البريد" value={userRecord.email || "غير محدد"} />
              <PanelInfo label="الهاتف" value={userRecord.phone || "غير محدد"} />
              <PanelInfo label="الدور" value={userRecord.role} />
              <PanelInfo label="الحالة" value={userRecord.accountStatus || "غير محدد"} />
              <PanelInfo label="الوظيفة" value={userRecord.jobTitle || "غير محدد"} />
              <PanelInfo label="القسم" value={userRecord.department || "غير محدد"} />
              <PanelInfo label="آخر دخول" value={formatDate(userRecord.lastLoginAt)} />
              <PanelInfo label="تاريخ الإنشاء" value={formatDate(userRecord.createdAt)} />
            </div>

            <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <h3 className="font-black text-white">ملخص الصلاحيات</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                وحدات مقروءة: {userRecord.permissionsSummary?.readableCount ?? 0}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(userRecord.permissionsSummary?.readableModules ?? []).length === 0 ? (
                  <span className="text-sm text-[var(--muted)]">لا توجد وحدات مقروءة مسجلة</span>
                ) : (
                  (userRecord.permissionsSummary?.readableModules ?? []).map((module) => (
                    <span key={module} className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-bold text-cyan-200">
                      {module}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <h3 className="font-black text-white">آخر نشاط</h3>
              {(userRecord.recentActivity ?? []).length === 0 ? (
                <p className="mt-3 text-sm text-[var(--muted)]">لا يوجد نشاط حديث</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {(userRecord.recentActivity ?? []).slice(0, 5).map((entry) => (
                    <div key={entry.id} className="rounded-[1rem] border border-[var(--border-color)] bg-[var(--surface)] p-3">
                      <p className="font-black text-white">{entry.action}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href={`/users/${userRecord.id}`} className={primaryButtonClassName}>
                فتح الصفحة الكاملة
              </Link>
              <button type="button" disabled className={secondaryButtonClassName}>
                سيتم تفعيل التعديل في المرحلة التالية
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function RoleEditorModal({
  editor,
  setEditor,
  catalog,
  loading,
  feedback,
  onSubmit,
}: {
  editor: RoleEditorState;
  setEditor: (value: RoleEditorState | null) => void;
  catalog: PermissionCatalogModule[];
  loading: boolean;
  feedback: string;
  onSubmit: () => void;
}) {
  const updateKeys = (nextKeys: string[]) =>
    setEditor({
      ...editor,
      selectedKeys: Array.from(new Set(nextKeys)).sort(),
    });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(1200px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black text-white">
                {editor.mode === "create"
                  ? "إضافة دور"
                  : editor.mode === "duplicate"
                    ? "نسخ الدور"
                    : "تعديل الدور"}
              </h2>
              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                {editor.sourceName
                  ? `المصدر الحالي: ${editor.sourceName}`
                  : "يمكنك تحديد الصلاحيات حسب الوحدات ثم حفظ الدور."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditor(null)} className={secondaryButtonClassName}>
                إغلاق
              </button>
              <button type="button" onClick={onSubmit} disabled={loading} className={primaryButtonClassName}>
                {loading ? "جار الحفظ..." : "حفظ"}
              </button>
            </div>
          </div>

          {feedback ? (
            <div className="mt-4 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">
              {feedback}
            </div>
          ) : null}

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Field label="اسم الدور">
              <input
                value={editor.name}
                onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                className={fieldClassName}
              />
            </Field>
            <Field label="وصف الدور">
              <input
                value={editor.description}
                onChange={(event) => setEditor({ ...editor, description: event.target.value })}
                className={fieldClassName}
              />
            </Field>
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            {catalog.map((module) => (
              <PermissionCard
                key={module.key}
                title={module.label}
                description={module.description}
                permissions={module.permissions}
                selectedKeys={editor.selectedKeys}
                onToggle={(key, checked) => {
                  const next = new Set(editor.selectedKeys);
                  if (checked) next.add(key);
                  else next.delete(key);
                  updateKeys(Array.from(next));
                }}
                onSelectAll={() =>
                  updateKeys([
                    ...editor.selectedKeys,
                    ...module.permissions.map((permission) => permission.key),
                  ])
                }
                onClearAll={() =>
                  updateKeys(
                    editor.selectedKeys.filter(
                      (key) => !module.permissions.some((permission) => permission.key === key),
                    ),
                  )
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PermissionDeniedCard() {
  return (
    <section className="glass-panel p-8">
      <h1 className="text-3xl font-black text-white">إدارة المستخدمين والصلاحيات</h1>
      <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
        ليس لديك صلاحية للوصول إلى إدارة المستخدمين.
      </p>
    </section>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="glass-panel p-5">
      <p className="text-sm font-bold text-[var(--muted)]">{title}</p>
      <p className="mt-3 text-3xl font-black text-white">{value}</p>
    </div>
  );
}

function MetricMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-lg font-black text-white">{value}</p>
    </div>
  );
}

function PanelInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.1rem] border border-[var(--border-color)] bg-[var(--surface)] p-3">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-1 font-black text-white">{value}</p>
    </div>
  );
}

function RoleStateBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-black ${
        active
          ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
          : "border border-rose-400/20 bg-rose-400/10 text-rose-100"
      }`}
    >
      {active ? "نشط" : "معطل"}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status || "غير محدد";
  const isActive = normalized.includes("نشط");
  const isSuspended = normalized.includes("موقوف");
  const isPending = normalized.includes("انتظار") || normalized.includes("جديد");

  const className = isActive
    ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
    : isSuspended
      ? "border-rose-400/20 bg-rose-400/10 text-rose-100"
      : isPending
        ? "border-amber-400/20 bg-amber-400/10 text-amber-100"
        : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)]";

  return (
    <span className={`rounded-full border px-3 py-1 text-xs font-black ${className}`}>
      {normalized}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black text-[var(--muted)]">{label}</span>
      {children}
    </label>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-[1.4rem] border border-rose-400/20 bg-rose-400/10 px-5 py-4 text-sm font-bold text-rose-100">
      {message}
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "غير محدد";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "غير محدد";
  return new Intl.DateTimeFormat("ar-YE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatCurrency(value: number) {
  return `${new Intl.NumberFormat("ar-YE").format(value || 0)} YER`;
}

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/50";

const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35 disabled:cursor-not-allowed disabled:opacity-60";

const actionButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-4 py-2 text-xs font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35";

const secondaryActionLinkClassName =
  "inline-flex items-center justify-center rounded-full bg-white/5 px-4 py-2 text-xs font-black text-[var(--text-primary)] transition hover:bg-white/10";

const dangerButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-rose-400/20 bg-rose-400/10 px-4 py-2 text-xs font-black text-rose-100 transition hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-50";
