"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";

import ExportActions from "@/components/shared/export-actions";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import DataTable, { ColumnDef } from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import EmployeeAllowanceModal from "@/components/users/employee-allowance-modal";
import PermissionCard from "@/components/users/permission-card";
import UserCreateWizard from "@/components/users/user-create-wizard";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  createRole,
  disableRole,
  duplicateRole,
  fetchAuditLogEntries,
  fetchEmployeeAllowances,
  fetchEmployeeAllowanceSummary,
  fetchPermissionCatalog,
  fetchPermissionTemplates,
  fetchRoles,
  fetchUserDetails,
  updateUser,
  updateRole,
} from "@/lib/api-client";
import { getEmployeeAllowanceSourceLabel } from "@/lib/employee-allowances";
import { OWNER_ROLE, MANAGER_ROLE } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuditLogEntry } from "@/types/audit";
import type { AppUser } from "@/types/auth";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";
import { normalizeArabicEncoding } from "@/lib/encoding";

type UsersView = "users" | "roles" | "templates" | "allowances" | "activity";

type AppUserSummary = AppUser & {
  permissionsSummary?: {
    modulesCount: number;
    readableModules: string[];
    readableCount: number;
  };
};

type UsersApiResponse = {
  data: AppUserSummary[];
  meta?: {
    page?: number;
    total?: number;
    totalPages?: number;
    limit?: number;
    count?: number;
    stats?: {
      totalUsers?: number;
      activeUsers?: number;
      suspendedUsers?: number;
      pendingUsers?: number;
      temporarilyLockedUsers?: number;
      rolesCount?: number;
      openInvites?: number;
    };
    filterOptions?: {
      roles?: string[];
      statuses?: string[];
      departments?: string[];
    };
  };
  error?: string;
};

type AuditPayload = { data?: AuditLogEntry[] };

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
  inviteSummary?: {
    type: "invite" | "reset";
    expiresAt: string;
    createdAt: string;
    createdById?: number | null;
  } | null;
};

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

type RoleEditorState = {
  mode: "create" | "edit" | "duplicate";
  roleId?: string;
  name: string;
  description: string;
  selectedKeys: string[];
  isActive: boolean;
  sourceName?: string;
};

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

const views: Array<{ id: UsersView; label: string }> = [
  { id: "users", label: "المستخدمون" },
  { id: "roles", label: "الأدوار" },
  { id: "templates", label: "قوالب الصلاحيات" },
  { id: "allowances", label: "مبالغ الموظفين" },
  { id: "activity", label: "سجل النشاط" },
];

export default function UsersManagementPage() {
  const { user } = useCurrentUser();
  const toast = useToast();
  const permissionKeys = user?.permissionKeys ?? user?.mobilePermissions ?? [];

  const canReadUsers =
    !!user &&
    (permissionKeys.includes("users.view") ||
      permissionKeys.includes("users.managePermissions") ||
      permissionKeys.includes("roles.view") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canCreateUsers =
    !!user &&
    (permissionKeys.includes("users.create") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canManageRoles =
    !!user &&
    (permissionKeys.includes("roles.view") ||
      permissionKeys.includes("roles.create") ||
      permissionKeys.includes("roles.edit") ||
      permissionKeys.includes("roles.duplicate") ||
      permissionKeys.includes("roles.delete") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canViewAllAllowances =
    !!user &&
    (permissionKeys.includes("employeeAllowances.viewAll") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canCreateAllowanceForEmployee =
    !!user &&
    (permissionKeys.includes("employeeAllowances.createForEmployee") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canEditUsernames =
    !!user &&
    (user.role === OWNER_ROLE || user.role === MANAGER_ROLE);

  const canAccessPage = canReadUsers || canViewAllAllowances;

  const [activeView, setActiveView] = useState<UsersView>(canReadUsers ? "users" : "allowances");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [usersPage, setUsersPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, 280);

  const [users, setUsers] = useState<AppUserSummary[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    suspendedUsers: 0,
    pendingUsers: 0,
    temporarilyLockedUsers: 0,
    rolesCount: 0,
    openInvites: 0,
  });
  const [usersReloadToken, setUsersReloadToken] = useState(0);
  const [usersPagination, setUsersPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
    limit: 0,
    count: 0,
  });
  const [usersFilterOptions, setUsersFilterOptions] = useState({
    roles: [] as string[],
    statuses: [] as string[],
    departments: [] as string[],
  });

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [isUsernameEditorOpen, setIsUsernameEditorOpen] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [usernameEditorError, setUsernameEditorError] = useState("");
  const [usernameSaving, setUsernameSaving] = useState(false);

  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState("");
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([]);
  const [templates, setTemplates] = useState<PermissionTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState("");
  const [activityEntries, setActivityEntries] = useState<AuditLogEntry[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");

  const [roleEditor, setRoleEditor] = useState<RoleEditorState | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState("");
  const [previewRole, setPreviewRole] = useState<RoleRecord | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<PermissionTemplate | null>(null);
  const [templateTargetRoleId, setTemplateTargetRoleId] = useState("");
  const [templateApplying, setTemplateApplying] = useState(false);

  const [isCreateWizardOpen, setIsCreateWizardOpen] = useState(false);
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);
  const [allowances, setAllowances] = useState<EmployeeAllowanceRecord[]>([]);
  const [allowancesSummary, setAllowancesSummary] = useState<AllowancesSummary | null>(null);
  const [allowancesLoading, setAllowancesLoading] = useState(false);
  const [allowancesError, setAllowancesError] = useState("");
  const [allowancesMonth, setAllowancesMonth] = useState(String(new Date().getMonth() + 1));
  const [allowancesYear, setAllowancesYear] = useState(String(new Date().getFullYear()));
  const [allowancesEmployeeFilter, setAllowancesEmployeeFilter] = useState("");
  const [allowancesSourceFilter, setAllowancesSourceFilter] = useState("");
  const [allowancesSearch, setAllowancesSearch] = useState("");
  const debouncedAllowanceSearch = useDebouncedValue(allowancesSearch, 260);

  const roleOptions = useMemo(() => usersFilterOptions.roles, [usersFilterOptions.roles]);
  const statusOptions = useMemo(() => usersFilterOptions.statuses, [usersFilterOptions.statuses]);
  const departmentOptions = useMemo(() => usersFilterOptions.departments, [usersFilterOptions.departments]);

  useEffect(() => {
    setUsersPage(1);
  }, [debouncedSearch, roleFilter, statusFilter, departmentFilter]);

  useEffect(() => {
    if (!canReadUsers) {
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
        if (departmentFilter) params.set("department", departmentFilter);
        params.set("take", "24");
        params.set("page", String(usersPage));

        const response = await fetch(`/api/users?${params.toString()}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/json; charset=utf-8" },
        });

        const payload = (await response.json()) as UsersApiResponse;
        if (!response.ok) {
          throw new Error(payload.error || "تعذر تحميل المستخدمين.");
        }

        if (!active) return;
        setUsers(Array.isArray(payload.data) ? payload.data : []);
        setUsersPagination({
          page: payload.meta?.page ?? usersPage,
          total: payload.meta?.total ?? 0,
          totalPages: payload.meta?.totalPages ?? 1,
          limit: payload.meta?.limit ?? 24,
          count: payload.meta?.count ?? 0,
        });
        setStats({
          totalUsers: payload.meta?.stats?.totalUsers ?? 0,
          activeUsers: payload.meta?.stats?.activeUsers ?? 0,
          suspendedUsers: payload.meta?.stats?.suspendedUsers ?? 0,
          pendingUsers: payload.meta?.stats?.pendingUsers ?? 0,
          temporarilyLockedUsers: payload.meta?.stats?.temporarilyLockedUsers ?? 0,
          rolesCount: payload.meta?.stats?.rolesCount ?? 0,
          openInvites: payload.meta?.stats?.openInvites ?? 0,
        });
        setUsersFilterOptions({
          roles: payload.meta?.filterOptions?.roles ?? [],
          statuses: payload.meta?.filterOptions?.statuses ?? [],
          departments: payload.meta?.filterOptions?.departments ?? [],
        });
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setUsers([]);
        setUsersPagination({
          page: 1,
          total: 0,
          totalPages: 1,
          limit: 0,
          count: 0,
        });
        setUsersFilterOptions({
          roles: [],
          statuses: [],
          departments: [],
        });
        setUsersError(error instanceof Error ? error.message : "تعذر تحميل المستخدمين.");
      } finally {
        if (active) setLoadingUsers(false);
      }
    };

    void loadUsers();
    return () => {
      active = false;
      controller.abort();
    };
  }, [canReadUsers, debouncedSearch, departmentFilter, roleFilter, statusFilter, usersPage, usersReloadToken]);

  useEffect(() => {
    if (!selectedUserId || !canReadUsers) {
      setSelectedUser(null);
      setDetailError("");
      setIsUsernameEditorOpen(false);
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
        setSelectedUser(null);
        setDetailError(error instanceof Error ? error.message : "تعذر تحميل ملف المستخدم.");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canReadUsers, selectedUserId]);

  const canEditSelectedUsername =
    canEditUsernames &&
    !!selectedUser &&
    !(selectedUser.role === OWNER_ROLE && user?.role !== OWNER_ROLE);

  useEffect(() => {
    if (!canManageRoles || !["roles", "templates"].includes(activeView)) {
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
        const message = error instanceof Error ? error.message : "تعذر تحميل الأدوار والصلاحيات.";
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
  }, [activeView, canManageRoles]);

  useEffect(() => {
    if (activeView !== "activity" || !canReadUsers) {
      return;
    }

    let active = true;
    setActivityLoading(true);
    setActivityError("");

    void fetchAuditLogEntries<AuditPayload>({ limit: 25, module: "users" })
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
  }, [activeView, canReadUsers]);

  useEffect(() => {
    if (activeView !== "allowances" || !canViewAllAllowances) {
      return;
    }

    let active = true;
    setAllowancesLoading(true);
    setAllowancesError("");

    Promise.all([
      fetchEmployeeAllowances({
        employeeId: allowancesEmployeeFilter || undefined,
        month: allowancesMonth,
        year: allowancesYear,
        sourceType: allowancesSourceFilter || undefined,
        q: debouncedAllowanceSearch || undefined,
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
        if (active) setAllowancesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    activeView,
    allowancesEmployeeFilter,
    allowancesMonth,
    allowancesSourceFilter,
    allowancesYear,
    canViewAllAllowances,
    debouncedAllowanceSearch,
  ]);

  useEffect(() => {
    if (!canReadUsers && canViewAllAllowances && activeView !== "allowances") {
      setActiveView("allowances");
    }
  }, [activeView, canReadUsers, canViewAllAllowances]);

  const openCreateRole = () =>
    setRoleEditor({
      mode: "create",
      name: "",
      description: "",
      selectedKeys: ["dashboard.view"],
      isActive: true,
    });

  const openUsernameEditor = () => {
    if (!selectedUser || !canEditSelectedUsername) return;
    setUsernameDraft(selectedUser.username);
    setUsernameEditorError("");
    setIsUsernameEditorOpen(true);
  };

  const submitUsernameEditor = async () => {
    if (!selectedUser) return;

    const nextUsername = usernameDraft.trim().toLowerCase();
    if (nextUsername.length < 3) {
      setUsernameEditorError("اسم المستخدم يجب أن يكون 3 أحرف على الأقل.");
      return;
    }

    setUsernameSaving(true);
    setUsernameEditorError("");

    try {
      const updatedUser = await updateUser(selectedUser.id, {
        username: nextUsername,
      });

      setSelectedUser((current) =>
        current && current.id === updatedUser.id
          ? { ...current, username: updatedUser.username }
          : current,
      );
      setUsers((current) =>
        current.map((item) =>
          item.id === updatedUser.id ? { ...item, username: updatedUser.username } : item,
        ),
      );
      setUsersReloadToken((current) => current + 1);
      setIsUsernameEditorOpen(false);
      toast.success("تم تحديث اسم المستخدم", "تم حفظ اسم المستخدم الجديد بنجاح.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر تحديث اسم المستخدم.";
      setUsernameEditorError(message);
      toast.error("فشل التحديث", message);
    } finally {
      setUsernameSaving(false);
    }
  };

  const openEditRole = (role: RoleRecord) =>
    setRoleEditor({
      mode: "edit",
      roleId: role.id,
      name: role.name,
      description: role.description,
      selectedKeys: role.permissionKeys,
      isActive: role.isActive,
      sourceName: role.name,
    });

  const openDuplicateRole = (role: RoleRecord) =>
    setRoleEditor({
      mode: "duplicate",
      roleId: role.id,
      name: `${role.name} - نسخة`,
      description: role.description,
      selectedKeys: role.permissionKeys,
      isActive: true,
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
        isActive: roleEditor.isActive,
      };

      if (roleEditor.mode === "create") {
        await createRole<RoleRecord>(payload);
        toast.success("تم إنشاء الدور", "أصبح الدور الجديد متاحًا للاستخدام.");
      } else if (roleEditor.mode === "duplicate" && roleEditor.roleId) {
        await duplicateRole<RoleRecord>(roleEditor.roleId, payload);
        toast.success("تم نسخ الدور", "تم إنشاء نسخة جديدة من الدور.");
      } else if (roleEditor.mode === "edit" && roleEditor.roleId) {
        await updateRole<RoleRecord>(roleEditor.roleId, payload);
        toast.success("تم تحديث الدور", "تم حفظ تعديلات الدور بنجاح.");
      }

      const refreshedRoles = await fetchRoles<RoleRecord[]>();
      setRoles(Array.isArray(refreshedRoles) ? refreshedRoles : []);
      setRoleEditor(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر حفظ الدور.";
      setRoleFeedback(message);
      toast.error("تعذر حفظ الدور", message);
    } finally {
      setRoleSaving(false);
    }
  };

  const handleDisableRole = async (role: RoleRecord) => {
    try {
      await disableRole<RoleRecord>(role.id);
      const refreshedRoles = await fetchRoles<RoleRecord[]>();
      setRoles(Array.isArray(refreshedRoles) ? refreshedRoles : []);
      toast.success("تم تعطيل الدور", `تم تعطيل الدور ${role.name}.`);
    } catch (error) {
      toast.error("تعذر تعطيل الدور", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    }
  };

  const handleApplyTemplateToRole = async () => {
    if (!previewTemplate || !templateTargetRoleId) {
      toast.error("اختر الدور أولًا", "حدد الدور الذي تريد تطبيق القالب عليه.");
      return;
    }

    const targetRole = roles.find((item) => item.id === templateTargetRoleId);
    if (!targetRole) {
      toast.error("الدور غير موجود", "تعذر العثور على الدور المطلوب.");
      return;
    }

    setTemplateApplying(true);
    try {
      await updateRole<RoleRecord>(targetRole.id, {
        name: targetRole.name,
        description: targetRole.description,
        permissionKeys: previewTemplate.permissionKeys,
        isActive: targetRole.isActive,
      });
      const refreshedRoles = await fetchRoles<RoleRecord[]>();
      setRoles(Array.isArray(refreshedRoles) ? refreshedRoles : []);
      toast.success("تم تطبيق القالب", `تم تطبيق قالب ${previewTemplate.name} على الدور ${targetRole.name}.`);
      setTemplateTargetRoleId("");
      setPreviewTemplate(null);
    } catch (error) {
      toast.error("تعذر تطبيق القالب", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setTemplateApplying(false);
    }
  };

  const resetUserFilters = () => {
    setSearch("");
    setRoleFilter("");
    setStatusFilter("");
    setDepartmentFilter("");
    setUsersPage(1);
  };

  const visibleViews = canReadUsers ? views : views.filter((view) => view.id === "allowances");

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        {!canAccessPage ? (
          <PermissionDeniedCard />
        ) : (
          <>
            <section className="hero-panel overflow-hidden p-6 lg:p-8">
              <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
                <div className="max-w-4xl">
                  <p className="text-sm font-bold text-[var(--accent-strong)]">مركز الإدارة</p>
                  <h1 className="mt-3 text-3xl font-black text-white md:text-5xl">إدارة المستخدمين والصلاحيات</h1>
                  <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                    مركز موحد لإدارة المستخدمين والحسابات والصلاحيات والأدوار والدعوات ومبالغ الموظفين، مع مسارات واضحة لكل عملية بدل
                    التبويبات المربكة أو الأزرار غير المكتملة.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {canCreateUsers ? (
                    <button type="button" onClick={() => setIsCreateWizardOpen(true)} className={primaryButtonClassName}>
                      إضافة مستخدم
                    </button>
                  ) : null}
                  {canManageRoles ? (
                    <>
                      <button type="button" onClick={() => setActiveView("roles")} className={secondaryButtonClassName}>
                        إدارة الأدوار
                      </button>
                      <button type="button" onClick={() => setActiveView("templates")} className={secondaryButtonClassName}>
                        قوالب الصلاحيات
                      </button>
                    </>
                  ) : null}
                  {canViewAllAllowances ? (
                    <button type="button" onClick={() => setActiveView("allowances")} className={secondaryButtonClassName}>
                      مبالغ الموظفين
                    </button>
                  ) : null}
                  {canReadUsers ? (
                    <button type="button" onClick={() => setActiveView("activity")} className={secondaryButtonClassName}>
                      سجل النشاط
                    </button>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
              <StatCard title="إجمالي المستخدمين" value={String(stats.totalUsers)} />
              <StatCard title="النشطون" value={String(stats.activeUsers)} />
              <StatCard title="الموقوفون" value={String(stats.suspendedUsers)} />
              <StatCard title="بانتظار التفعيل" value={String(stats.pendingUsers)} />
              <StatCard title="المقفلون مؤقتًا" value={String(stats.temporarilyLockedUsers)} />
              <StatCard title="عدد الأدوار" value={String(stats.rolesCount)} />
              <StatCard title="دعوات مفتوحة" value={String(stats.openInvites)} />
            </section>

            <section className="glass-panel p-4">
              <div className="flex flex-wrap gap-2">
                {visibleViews.map((view) => (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => setActiveView(view.id)}
                    className={activeView === view.id ? primaryButtonClassName : secondaryButtonClassName}
                  >
                    {view.label}
                  </button>
                ))}
              </div>
            </section>

            {activeView === "users" ? (
              <section className="space-y-6">
                <section className="glass-panel p-5">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white">قائمة المستخدمين</h2>
                      <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                        ابحث وفلتر ثم افتح ملف المستخدم أو انتقل مباشرة إلى تعديل الصلاحيات والحالة وكلمة المرور والمبالغ.
                      </p>
                    </div>
                    <button type="button" onClick={resetUserFilters} className={secondaryButtonClassName}>
                      إعادة تعيين الفلاتر
                    </button>
                  </div>

                  <div className="mt-5">
                    <SmartFilterBar
                      searchQuery={search}
                      onSearchChange={setSearch}
                      searchPlaceholder="ابحث بالاسم أو اسم المستخدم أو البريد أو الهاتف أو الدور أو القسم"
                      filters={[
                        {
                          key: "role",
                          label: "كل الأدوار",
                          value: roleFilter,
                          onChange: setRoleFilter,
                          options: usersFilterOptions.roles.map((role) => ({ value: role, label: role })),
                        },
                        {
                          key: "status",
                          label: "كل الحالات",
                          value: statusFilter,
                          onChange: setStatusFilter,
                          options: usersFilterOptions.statuses.map((status) => ({ value: status, label: status })),
                        },
                        {
                          key: "department",
                          label: "كل الأقسام",
                          value: departmentFilter,
                          onChange: setDepartmentFilter,
                          options: usersFilterOptions.departments.map((department) => ({ value: department, label: department })),
                        },
                      ]}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm">
                    <p className="text-[var(--muted)]">
                      {search.trim() ? `نتائج البحث عن: ${search.trim()}` : "عرض المستخدمين حسب الفلاتر الحالية"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1 font-bold text-[var(--text-primary)]">
                        الإجمالي: {usersPagination.total}
                      </span>
                      <span className="rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1 font-bold text-[var(--text-primary)]">
                        الصفحة: {usersPagination.page}/{usersPagination.totalPages}
                      </span>
                    </div>
                  </div>
                </section>

                <section className="glass-panel p-0">
                  {loadingUsers ? <LoadingBlock label="جارٍ تحميل المستخدمين..." /> : null}
                  {usersError ? <ErrorBanner message={usersError} /> : null}
                  {!loadingUsers && !usersError && users.length === 0 ? (
                    <EmptyState title="لا يوجد مستخدمون" description="لم يتم العثور على مستخدمين بهذه الفلاتر الحالية." />
                  ) : null}

                  {!loadingUsers && !usersError && users.length > 0 ? (
                    <>
                      <div className="grid gap-4 p-4 lg:hidden">
                        {users.map((item) => (
                          <MobileListCard key={item.id}>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-lg font-black text-white">{normalizeArabicEncoding(item.name)}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">@{normalizeArabicEncoding(item.username)}</p>
                              </div>
                              <StatusBadge status={item.accountStatus || "غير محدد"} />
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <MetricMini label="الدور" value={normalizeArabicEncoding(item.role)} />
                              <MetricMini label="القسم" value={normalizeArabicEncoding(item.department) || "غير محدد"} />
                              <MetricMini label="الوظيفة" value={normalizeArabicEncoding(item.jobTitle) || "غير محدد"} />
                              <MetricMini label="آخر دخول" value={formatDate(item.lastLoginAt)} />
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button type="button" onClick={() => setSelectedUserId(item.id)} className={actionButtonClassName}>
                                فتح الملخص
                              </button>
                              <Link href={`/users/${item.id}`} className={actionButtonClassName}>
                                فتح الملف
                              </Link>
                              <Link href={`/users/${item.id}?action=edit`} className={actionButtonClassName}>
                                تعديل
                              </Link>
                              <Link href={`/users/${item.id}?tab=permissions`} className={actionButtonClassName}>
                                الصلاحيات
                              </Link>
                              <Link href={`/users/${item.id}?tab=security&action=password`} className={actionButtonClassName}>
                                كلمة المرور
                              </Link>
                              <Link href={`/users/${item.id}?tab=security&action=status`} className={actionButtonClassName}>
                                الحالة
                              </Link>
                              <Link href={`/users/${item.id}?tab=allowances`} className={actionButtonClassName}>
                                المبالغ
                              </Link>
                            </div>
                          </MobileListCard>
                        ))}
                      </div>

                      <DataTable
                        columns={[
                          { key: "user", label: "المستخدم", align: "right" },
                          { key: "role", label: "الدور", align: "right" },
                          { key: "department", label: "القسم / الوظيفة", align: "right" },
                          { key: "status", label: "الحالة", align: "right" },
                          { key: "lastLogin", label: "آخر دخول", align: "right" },
                          { key: "actions", label: "الإجراءات", align: "right" },
                        ]}
                        minWidth="1000px"
                      >
                        {users.map((item) => (
                          <tr key={item.id} className="border-b border-[var(--border-color)]/70 align-top last:border-b-0 hover:bg-white/5 transition-colors">
                            <td className="px-4 py-4">
                              <button type="button" onClick={() => setSelectedUserId(item.id)} className="text-right">
                                <p className="font-black text-white">{normalizeArabicEncoding(item.name)}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">@{normalizeArabicEncoding(item.username)}</p>
                                <p className="mt-2 text-xs text-[var(--muted)]">{normalizeArabicEncoding(item.email) || normalizeArabicEncoding(item.phone) || "غير محدد"}</p>
                              </button>
                            </td>
                            <td className="px-4 py-4 text-sm font-bold text-[var(--text-primary)]">{normalizeArabicEncoding(item.role)}</td>
                            <td className="px-4 py-4">
                              <p className="text-sm font-bold text-[var(--text-primary)]">{normalizeArabicEncoding(item.department) || "غير محدد"}</p>
                              <p className="mt-1 text-xs text-[var(--muted)]">{normalizeArabicEncoding(item.jobTitle) || "بدون وظيفة محددة"}</p>
                            </td>
                            <td className="px-4 py-4">
                              <StatusBadge status={item.accountStatus || "غير محدد"} />
                            </td>
                            <td className="px-4 py-4 text-sm text-[var(--muted)]">{formatDate(item.lastLoginAt)}</td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={() => setSelectedUserId(item.id)} className={actionButtonClassName}>
                                  فتح الملخص
                                </button>
                                <Link href={`/users/${item.id}`} className={actionButtonClassName}>
                                  فتح الملف
                                </Link>
                                <Link href={`/users/${item.id}?action=edit`} className={actionButtonClassName}>
                                  تعديل
                                </Link>
                                <Link href={`/users/${item.id}?tab=permissions`} className={actionButtonClassName}>
                                  الصلاحيات
                                </Link>
                                <Link href={`/users/${item.id}?tab=security&action=password`} className={actionButtonClassName}>
                                  كلمة المرور
                                </Link>
                                <Link href={`/users/${item.id}?tab=security&action=status`} className={actionButtonClassName}>
                                  الحالة
                                </Link>
                                <Link href={`/users/${item.id}?tab=allowances`} className={actionButtonClassName}>
                                  المبالغ
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </DataTable>
                      <div className="px-4 pb-4">
                        <PaginationControls
                          page={usersPagination.page}
                          totalPages={usersPagination.totalPages}
                          totalItems={usersPagination.total}
                          rangeStart={
                            usersPagination.total === 0
                              ? 0
                              : (usersPagination.page - 1) * (usersPagination.limit || 24) + 1
                          }
                          rangeEnd={Math.min(
                            usersPagination.page * (usersPagination.limit || 24),
                            usersPagination.total,
                          )}
                          onPageChange={setUsersPage}
                          onNext={() =>
                            setUsersPage((current) =>
                              Math.min(current + 1, usersPagination.totalPages),
                            )
                          }
                          onPrevious={() =>
                            setUsersPage((current) => Math.max(current - 1, 1))
                          }
                        />
                      </div>
                    </>
                  ) : null}
                </section>

                <UserDrawer
                  open={selectedUserId !== null}
                  loading={detailLoading}
                  error={detailError}
                  userRecord={selectedUser}
                  canEditUsername={canEditSelectedUsername}
                  onEditUsername={openUsernameEditor}
                  onClose={() => {
                    setSelectedUserId(null);
                    setIsUsernameEditorOpen(false);
                  }}
                />
              </section>
            ) : null}

            {activeView === "roles" ? (
              <section className="space-y-6">
                <section className="glass-panel p-6">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white">إدارة الأدوار</h2>
                      <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--muted)]">
                        عرض وإنشاء ونسخ وتعديل وتعطيل الأدوار من مكان واحد، مع حماية الأدوار الحساسة وإظهار عدد المستخدمين وعدد الصلاحيات.
                      </p>
                    </div>
                    {canManageRoles ? (
                      <button type="button" onClick={openCreateRole} className={primaryButtonClassName}>
                        إضافة دور
                      </button>
                    ) : null}
                  </div>
                </section>

                <section className="glass-panel p-0">
                  {rolesLoading ? <LoadingBlock label="جارٍ تحميل الأدوار..." /> : null}
                  {rolesError ? <ErrorBanner message={rolesError} /> : null}
                  {!rolesLoading && !rolesError && roles.length === 0 ? (
                    <EmptyState title="لا توجد أدوار" description="لم يتم العثور على أدوار متاحة للعرض." />
                  ) : null}
                  {!rolesLoading && !rolesError && roles.length > 0 ? (
                    <div className="grid gap-4 p-4 md:grid-cols-2 2xl:grid-cols-3">
                      {roles.map((role) => (
                        <article key={role.id} className="rounded-[1.7rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-lg font-black text-white">{role.name}</p>
                              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{role.description || "بدون وصف إضافي"}</p>
                            </div>
                            <RoleStateBadge active={role.isActive} />
                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            <MetricMini label="المستخدمون" value={String(role.usersCount)} />
                            <MetricMini label="الصلاحيات" value={String(role.permissionsCount)} />
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <button type="button" onClick={() => setPreviewRole(role)} className={actionButtonClassName}>
                              عرض
                            </button>
                            {canManageRoles ? (
                              <>
                                <button type="button" onClick={() => openEditRole(role)} className={actionButtonClassName}>
                                  تعديل
                                </button>
                                <button type="button" onClick={() => openDuplicateRole(role)} className={actionButtonClassName}>
                                  نسخ الدور
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDisableRole(role)}
                                  disabled={role.isProtected || !role.isActive}
                                  className={dangerButtonClassName}
                                >
                                  تعطيل الدور
                                </button>
                              </>
                            ) : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </section>
              </section>
            ) : null}

            {activeView === "templates" ? (
              <section className="space-y-6">
                <section className="glass-panel p-6">
                  <h2 className="text-2xl font-black text-white">قوالب الصلاحيات</h2>
                  <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--muted)]">
                    معاينة القوالب الجاهزة ثم تطبيقها مباشرة على دور موجود، مع إبقاء تخصيصات المستخدمين الفردية خارج هذا التغيير.
                  </p>
                </section>

                <section className="glass-panel p-0">
                  {templatesLoading ? <LoadingBlock label="جارٍ تحميل القوالب..." /> : null}
                  {templatesError ? <ErrorBanner message={templatesError} /> : null}
                  {!templatesLoading && !templatesError && templates.length === 0 ? (
                    <EmptyState title="لا توجد قوالب" description="لم يتم العثور على قوالب صلاحيات متاحة." />
                  ) : null}
                  {!templatesLoading && !templatesError && templates.length > 0 ? (
                    <div className="grid gap-4 p-4 md:grid-cols-2 2xl:grid-cols-3">
                      {templates.map((template) => (
                        <article key={template.id} className="rounded-[1.7rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
                          <p className="text-lg font-black text-white">{template.name}</p>
                          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{template.description}</p>

                          <div className="mt-4 flex flex-wrap gap-2">
                            {(template.modules ?? template.permissionKeys.map((key) => key.split(".")[0]))
                              .slice(0, 6)
                              .map((moduleKey) => (
                                <span
                                  key={moduleKey}
                                  className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100"
                                >
                                  {moduleKey}
                                </span>
                              ))}
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <button type="button" onClick={() => setPreviewTemplate(template)} className={actionButtonClassName}>
                              معاينة الصلاحيات
                            </button>
                            {canManageRoles ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewTemplate(template);
                                  setTemplateTargetRoleId("");
                                }}
                                className={primaryButtonClassName}
                              >
                                تطبيق على دور
                              </button>
                            ) : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </section>
              </section>
            ) : null}

            {activeView === "allowances" ? (
              <section className="space-y-6">
                <section className="glass-panel p-6">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white">مبالغ الموظفين / الاستلامات الشهرية</h2>
                      <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--muted)]">
                        سجل خاص بمبالغ الموظفين منفصل عن مالية المرضى والصيدلية، مع ملخص شهري وفلترة حسب الموظف والشهر ونوع المصدر.
                      </p>
                    </div>
                    {canCreateAllowanceForEmployee ? (
                      <button type="button" onClick={() => setIsAllowanceModalOpen(true)} className={primaryButtonClassName}>
                        تسجيل مبلغ لموظف
                      </button>
                    ) : null}
                  </div>
                </section>

                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <StatCard title="إجمالي هذا الشهر" value={formatCurrency(allowancesSummary?.totalAmount ?? 0)} />
                  <StatCard title="الموظفون المسجلون" value={String(allowancesSummary?.employeesCount ?? 0)} />
                  <StatCard title="عدد السجلات" value={String(allowancesSummary?.recordsCount ?? 0)} />
                  <StatCard title="أكبر مبلغ" value={formatCurrency(allowancesSummary?.maxAmount ?? 0)} />
                </section>

                <section className="glass-panel p-5">
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                    <Field label="الشهر">
                      <select value={allowancesMonth} onChange={(event) => setAllowancesMonth(event.target.value)} className={fieldClassName}>
                        {Array.from({ length: 12 }, (_, index) => String(index + 1)).map((month) => (
                          <option key={month} value={month}>
                            {month}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="السنة">
                      <input
                        value={allowancesYear}
                        onChange={(event) => setAllowancesYear(event.target.value)}
                        className={fieldClassName}
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="الموظف">
                      <select
                        value={allowancesEmployeeFilter}
                        onChange={(event) => setAllowancesEmployeeFilter(event.target.value)}
                        className={fieldClassName}
                      >
                        <option value="">كل الموظفين</option>
                        {users.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="نوع المصدر">
                      <select
                        value={allowancesSourceFilter}
                        onChange={(event) => setAllowancesSourceFilter(event.target.value)}
                        className={fieldClassName}
                      >
                        <option value="">كل الأنواع</option>
                        <option value="manager">مدير</option>
                        <option value="support">دعم</option>
                        <option value="transport">مواصلات</option>
                        <option value="allowance">مصروف</option>
                        <option value="other">أخرى</option>
                      </select>
                    </Field>
                    <Field label="بحث بالاسم">
                      <input
                        value={allowancesSearch}
                        onChange={(event) => setAllowancesSearch(event.target.value)}
                        className={fieldClassName}
                      />
                    </Field>
                  </div>
                </section>

                <section className="glass-panel p-0">
                  {allowancesLoading ? <LoadingBlock label="جارٍ تحميل مبالغ الموظفين..." /> : null}
                  {allowancesError ? <ErrorBanner message={allowancesError} /> : null}
                  {!allowancesLoading && !allowancesError && allowances.length === 0 ? (
                    <EmptyState title="لا توجد سجلات" description="لم يتم العثور على سجلات مبالغ بهذه الفلاتر الحالية." />
                  ) : null}
                  {!allowancesLoading && !allowancesError && allowances.length > 0 ? (
                    <>
                      <div className="hidden overflow-x-auto xl:block">
                        <table className="min-w-full text-right">
                          <thead className="border-b border-[var(--border-color)] bg-white/5">
                            <tr className="text-xs font-black uppercase tracking-wide text-[var(--muted)]">
                              <th className="px-4 py-4">الموظف</th>
                              <th className="px-4 py-4">المبلغ</th>
                              <th className="px-4 py-4">التاريخ</th>
                              <th className="px-4 py-4">نوع المصدر</th>
                              <th className="px-4 py-4">الملاحظات</th>
                              <th className="px-4 py-4">من سجّل</th>
                            </tr>
                          </thead>
                          <tbody>
                            {allowances.map((record) => (
                              <tr key={record.id} className="border-b border-[var(--border-color)]/70 last:border-b-0">
                                <td className="px-4 py-4">
                                  <Link href={`/users/${record.employeeId}?tab=allowances`} className="font-black text-white hover:text-[var(--accent)]">
                                    {record.employeeName}
                                  </Link>
                                </td>
                                <td className="px-4 py-4 font-black text-white">{formatCurrency(record.amount)}</td>
                                <td className="px-4 py-4 text-sm text-[var(--muted)]">{formatDate(record.receivedAt)}</td>
                                <td className="px-4 py-4 text-sm text-[var(--text-primary)]">
                                  {getEmployeeAllowanceSourceLabel(record.sourceType)}
                                </td>
                                <td className="px-4 py-4 text-sm text-[var(--muted)]">{record.notes || record.sourceName || "لا توجد ملاحظات"}</td>
                                <td className="px-4 py-4 text-sm text-[var(--text-primary)]">{record.createdByName || "غير محدد"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid gap-4 p-4 xl:hidden">
                        {allowances.map((record) => (
                          <article key={record.id} className="rounded-[1.6rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <Link href={`/users/${record.employeeId}?tab=allowances`} className="text-lg font-black text-white hover:text-[var(--accent)]">
                                  {record.employeeName}
                                </Link>
                                <p className="mt-2 text-sm text-[var(--muted)]">{formatDate(record.receivedAt)}</p>
                              </div>
                              <span className="font-black text-white">{formatCurrency(record.amount)}</span>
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
              </section>
            ) : null}

            {activeView === "activity" ? (
              <section className="space-y-6">
                <section className="glass-panel p-6">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div>
                      <h2 className="text-2xl font-black text-white">سجل نشاط المستخدمين</h2>
                      <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--muted)]">
                        آخر العمليات المرتبطة بإدارة الحسابات والصلاحيات، مع إمكانية فتح السجل الكامل في شاشة Audit Log.
                      </p>
                    </div>
                    <Link href="/audit-log?module=users" className={secondaryButtonClassName}>
                      فتح السجل الكامل
                    </Link>
                  </div>
                </section>

                <section className="glass-panel p-6">
                  {activityLoading ? <LoadingBlock label="جارٍ تحميل سجل النشاط..." /> : null}
                  {activityError ? <ErrorBanner message={activityError} /> : null}
                  {!activityLoading && !activityError && activityEntries.length === 0 ? (
                    <EmptyState title="لا يوجد نشاط حديث" description="لم يتم العثور على عمليات حديثة في إدارة المستخدمين." />
                  ) : null}
                  {!activityLoading && !activityError && activityEntries.length > 0 ? (
                    <div className="space-y-3">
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

      {previewRole ? (
        <RolePreviewDrawer role={previewRole} onClose={() => setPreviewRole(null)} onEdit={() => openEditRole(previewRole)} />
      ) : null}

      {previewTemplate ? (
        <TemplatePreviewModal
          template={previewTemplate}
          catalog={catalog}
          roles={roles}
          targetRoleId={templateTargetRoleId}
          canApply={canManageRoles}
          applying={templateApplying}
          onClose={() => {
            setPreviewTemplate(null);
            setTemplateTargetRoleId("");
          }}
          onTargetRoleChange={setTemplateTargetRoleId}
          onApply={() => void handleApplyTemplateToRole()}
        />
      ) : null}

      <UserCreateWizard
        key={`user-create-${isCreateWizardOpen ? usersReloadToken + 1 : usersReloadToken}`}
        open={isCreateWizardOpen}
        onClose={() => setIsCreateWizardOpen(false)}
        onCreated={(payload) => {
          setIsCreateWizardOpen(false);
          setUsersReloadToken((current) => current + 1);
          toast.success("تم إنشاء المستخدم", `تم إنشاء الحساب ${payload.data.name} بنجاح.`);
          if (payload.meta?.inviteLink) {
            toast.success("رابط الدعوة جاهز", payload.meta.inviteLink);
          }
          setActiveView("users");
          setSearch("");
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
          toast.success("تم تسجيل المبلغ", "أصبح السجل ظاهرًا داخل تبويب مبالغ الموظفين.");
        }}
      />
      <UsernameEditorModal
        open={isUsernameEditorOpen}
        value={usernameDraft}
        error={usernameEditorError}
        saving={usernameSaving}
        onChange={setUsernameDraft}
        onClose={() => setIsUsernameEditorOpen(false)}
        onSubmit={() => void submitUsernameEditor()}
      />
    </ProtectedPage>
  );
}

function UserDrawer({
  open,
  onClose,
  loading,
  error,
  userRecord,
  canEditUsername,
  onEditUsername,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  error: string;
  userRecord: UserDetailPayload | null;
  canEditUsername: boolean;
  onEditUsername: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm">
      <div className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-white">ملخص المستخدم</h2>
          <button type="button" onClick={onClose} className={secondaryButtonClassName}>
            إغلاق
          </button>
        </div>

        {loading ? <LoadingBlock label="جارٍ تحميل ملف المستخدم..." /> : null}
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
              <PanelInfo label="القسم" value={userRecord.department || "غير محدد"} />
              <PanelInfo label="الوظيفة" value={userRecord.jobTitle || "غير محدد"} />
              <PanelInfo label="آخر دخول" value={formatDate(userRecord.lastLoginAt)} />
              <PanelInfo label="تاريخ الإنشاء" value={formatDate(userRecord.createdAt)} />
            </div>

            <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <h3 className="font-black text-white">ملخص الصلاحيات</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                وحدات مقروءة: {userRecord.permissionsSummary?.readableCount ?? 0}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(userRecord.permissionsSummary?.readableModules ?? []).length > 0 ? (
                  (userRecord.permissionsSummary?.readableModules ?? []).map((module) => (
                    <span key={module} className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100">
                      {module}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[var(--muted)]">لا توجد وحدات مفعلة للعرض</span>
                )}
              </div>
            </div>

            <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
              <h3 className="font-black text-white">الأمان والدعوات</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <PanelInfo label="إجبار تغيير كلمة المرور" value={userRecord.mustChangePassword ? "مطلوب" : "غير مطلوب"} />
                <PanelInfo
                  label="الدعوة المفتوحة"
                  value={userRecord.inviteSummary ? `تنتهي ${formatDate(userRecord.inviteSummary.expiresAt)}` : "لا توجد دعوة مفتوحة"}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href={`/users/${userRecord.id}`} className={primaryButtonClassName}>
                فتح الملف الكامل
              </Link>
              {canEditUsername ? (
                <button type="button" onClick={onEditUsername} className={actionButtonClassName}>
                  تعديل اسم المستخدم
                </button>
              ) : null}
              <Link href={`/users/${userRecord.id}?action=edit`} className={actionButtonClassName}>
                تعديل البيانات
              </Link>
              <Link href={`/users/${userRecord.id}?tab=permissions`} className={actionButtonClassName}>
                الصلاحيات
              </Link>
              <Link href={`/users/${userRecord.id}?tab=security&action=password`} className={actionButtonClassName}>
                كلمة المرور
              </Link>
              <Link href={`/users/${userRecord.id}?tab=security&action=status`} className={actionButtonClassName}>
                الحالة
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function UsernameEditorModal({
  open,
  value,
  error,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  open: boolean;
  value: string;
  error: string;
  saving: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-black text-white">تعديل اسم المستخدم</h2>
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إغلاق
            </button>
          </div>

          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
            هذا الإجراء محمي ومتاح فقط لمالك النظام أو مدير النظام، وسيتم تسجيله في سجل العمليات.
          </p>

          <div className="mt-5">
            <Field label="اسم المستخدم الجديد">
              <input
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={fieldClassName}
                dir="ltr"
                autoComplete="off"
              />
            </Field>
          </div>

          {error ? (
            <div className="mt-4 rounded-[1.2rem] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm font-bold text-rose-100">
              {error}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إلغاء
            </button>
            <button type="button" onClick={onSubmit} disabled={saving} className={primaryButtonClassName}>
              {saving ? "جارٍ الحفظ..." : "حفظ اسم المستخدم"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RolePreviewDrawer({
  role,
  onClose,
  onEdit,
}: {
  role: RoleRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm">
      <div className="absolute inset-y-0 right-0 w-full max-w-xl overflow-y-auto border-l border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-white">تفاصيل الدور</h2>
          <button type="button" onClick={onClose} className={secondaryButtonClassName}>
            إغلاق
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xl font-black text-white">{role.name}</p>
              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{role.description || "بدون وصف إضافي"}</p>
            </div>
            <RoleStateBadge active={role.isActive} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricMini label="المستخدمون المرتبطون" value={String(role.usersCount)} />
            <MetricMini label="عدد الصلاحيات" value={String(role.permissionsCount)} />
          </div>

          <div className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <h3 className="font-black text-white">أهم الصلاحيات</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {role.permissionKeys.slice(0, 16).map((key) => (
                <span key={key} className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100">
                  {key}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onEdit} className={primaryButtonClassName}>
              تعديل الدور
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplatePreviewModal({
  template,
  catalog,
  roles,
  targetRoleId,
  canApply,
  applying,
  onClose,
  onTargetRoleChange,
  onApply,
}: {
  template: PermissionTemplate;
  catalog: PermissionCatalogModule[];
  roles: RoleRecord[];
  targetRoleId: string;
  canApply: boolean;
  applying: boolean;
  onClose: () => void;
  onTargetRoleChange: (value: string) => void;
  onApply: () => void;
}) {
  const modulesMap = new Map(catalog.map((item) => [item.key, item]));
  const touchedModules = Array.from(new Set(template.permissionKeys.map((key) => key.split(".")[0])));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(1100px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <h2 className="text-2xl font-black text-white">{template.name}</h2>
              <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--muted)]">{template.description}</p>
            </div>
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إغلاق
            </button>
          </div>

          {canApply ? (
            <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_auto]">
              <select value={targetRoleId} onChange={(event) => onTargetRoleChange(event.target.value)} className={fieldClassName}>
                <option value="">اختر الدور الذي سيستقبل القالب</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={onApply} disabled={applying} className={primaryButtonClassName}>
                {applying ? "جارٍ التطبيق..." : "تطبيق على دور"}
              </button>
            </div>
          ) : null}

          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            {touchedModules.map((moduleKey) => {
              const moduleEntry = modulesMap.get(moduleKey);
              if (!moduleEntry) return null;
              return (
                <PermissionCard
                  key={moduleEntry.key}
                  title={moduleEntry.label}
                  description={moduleEntry.description}
                  permissions={moduleEntry.permissions}
                  selectedKeys={template.permissionKeys}
                  roleKeys={template.permissionKeys}
                  readOnly
                  onToggle={() => undefined}
                />
              );
            })}
          </div>
        </div>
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
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(1180px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <h2 className="text-2xl font-black text-white">
                {editor.mode === "create" ? "إضافة دور" : editor.mode === "duplicate" ? "نسخ الدور" : "تعديل الدور"}
              </h2>
              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                {editor.sourceName ? `المصدر الحالي: ${editor.sourceName}` : "حدد الصلاحيات حسب الوحدات ثم احفظ الدور."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditor(null)} className={secondaryButtonClassName}>
                إغلاق
              </button>
              <button type="button" onClick={onSubmit} disabled={loading} className={primaryButtonClassName}>
                {loading ? "جارٍ الحفظ..." : "حفظ الدور"}
              </button>
            </div>
          </div>

          {feedback ? (
            <div className="mt-4 rounded-[1.2rem] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm font-bold text-rose-100">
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
                onSelectAll={() => updateKeys([...editor.selectedKeys, ...module.permissions.map((permission) => permission.key)])}
                onClearAll={() =>
                  updateKeys(
                    editor.selectedKeys.filter((key) => !module.permissions.some((permission) => permission.key === key)),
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
      <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">ليس لديك صلاحية للوصول إلى إدارة المستخدمين.</p>
    </section>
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
      <p className="mt-2 text-base font-black text-white">{value}</p>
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
  const lower = normalized.toLowerCase();
  const isActive = lower.includes("نشط") || lower.includes("active");
  const isSuspended = lower.includes("موقوف") || lower.includes("suspended");
  const isPending = lower.includes("انتظار") || lower.includes("pending");
  const isLocked = lower.includes("مقفل") || lower.includes("locked");

  const className = isActive
    ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
    : isSuspended
      ? "border-rose-400/20 bg-rose-400/10 text-rose-100"
      : isPending
        ? "border-amber-400/20 bg-amber-400/10 text-amber-100"
        : isLocked
          ? "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-100"
          : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)]";

  return <span className={`rounded-full border px-3 py-1 text-xs font-black ${className}`}>{normalized}</span>;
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

const dangerButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-rose-400/20 bg-rose-400/10 px-4 py-2 text-xs font-black text-rose-100 transition hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-50";
