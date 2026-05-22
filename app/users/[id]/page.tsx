"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import EmployeeAllowanceModal from "@/components/users/employee-allowance-modal";
import PermissionCard from "@/components/users/permission-card";
import {
  createUserInviteLink,
  fetchPermissionCatalog,
  fetchPermissionTemplates,
  fetchUserAllowances,
  fetchUserDetails,
  patchUserPermissions,
  patchUserStatus,
  resetUserPassword,
  updateUser,
} from "@/lib/api-client";
import { getEmployeeAllowanceSourceLabel } from "@/lib/employee-allowances";
import { OWNER_ROLE, MANAGER_ROLE } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { AuditLogEntry } from "@/types/audit";
import type { AppUser } from "@/types/auth";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";

type TabId = "overview" | "permissions" | "activity" | "allowances" | "security";
type ActionMode = "" | "edit" | "status" | "password" | "invite";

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
};

type UserDetailPayload = AppUser & {
  permissionsSummary?: {
    modulesCount: number;
    readableModules: string[];
    readableCount: number;
  };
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

type UserAllowancesPayload = {
  records: EmployeeAllowanceRecord[];
  summary: {
    month: number;
    year: number;
    monthTotal: number;
    monthCount: number;
    yearTotal: number;
    yearCount: number;
  };
};

const tabs: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "���� ����" },
  { id: "permissions", label: "���������" },
  { id: "activity", label: "������" },
  { id: "allowances", label: "����� ������" },
  { id: "security", label: "������ ��������" },
];

export default function UserDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const userId = Number(resolvedParams.id);
  const searchParams = useSearchParams();
  const { user } = useCurrentUser();
  const toast = useToast();

  const currentPermissionKeys = user?.permissionKeys ?? user?.mobilePermissions ?? [];
  const isSelfRecord = user?.id === userId;

  const canViewOwnAllowances = currentPermissionKeys.includes("employeeAllowances.viewOwn");
  const canCreateOwnAllowances = currentPermissionKeys.includes("employeeAllowances.createOwn");
  const canViewAllAllowances =
    currentPermissionKeys.includes("employeeAllowances.viewAll") ||
    user?.role === OWNER_ROLE ||
    user?.role === MANAGER_ROLE;
  const canCreateAllowanceForEmployee =
    currentPermissionKeys.includes("employeeAllowances.createForEmployee") ||
    user?.role === OWNER_ROLE ||
    user?.role === MANAGER_ROLE;
  const canViewUsers =
    !!user &&
    (currentPermissionKeys.includes("users.view") ||
      currentPermissionKeys.includes("users.managePermissions") ||
      currentPermissionKeys.includes("roles.view") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canOpenPage = canViewUsers || (isSelfRecord && (canViewOwnAllowances || canCreateOwnAllowances));
  const canViewAllowanceTab = canViewAllAllowances || (isSelfRecord && canViewOwnAllowances);
  const canCreateAllowanceHere = canCreateAllowanceForEmployee || (isSelfRecord && canCreateOwnAllowances);
  const canManagePermissions =
    !!user &&
    (currentPermissionKeys.includes("users.managePermissions") ||
      currentPermissionKeys.includes("roles.edit") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canEditDetails =
    !!user &&
    (currentPermissionKeys.includes("users.edit") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canChangeStatus =
    !!user &&
    (currentPermissionKeys.includes("users.changeStatus") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);
  const canResetPassword =
    !!user &&
    (currentPermissionKeys.includes("users.resetPassword") ||
      user.role === OWNER_ROLE ||
      user.role === MANAGER_ROLE);

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [actionMode, setActionMode] = useState<ActionMode>("");
  const [record, setRecord] = useState<UserDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([]);
  const [templates, setTemplates] = useState<PermissionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [permissionsNotice, setPermissionsNotice] = useState("");

  const [editForm, setEditForm] = useState({
    name: "",
    username: "",
    email: "",
    phone: "",
    department: "",
    jobTitle: "",
    notes: "",
  });
  const [statusValue, setStatusValue] = useState("active");
  const [passwordMode, setPasswordMode] = useState<"temporary" | "invite">("temporary");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [latestInviteLink, setLatestInviteLink] = useState("");
  const [latestInviteExpiry, setLatestInviteExpiry] = useState("");

  const [allowancesData, setAllowancesData] = useState<UserAllowancesPayload | null>(null);
  const [allowancesLoading, setAllowancesLoading] = useState(false);
  const [allowancesError, setAllowancesError] = useState("");
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const requestedAction = searchParams.get("action");
    if (requestedTab && tabs.some((tab) => tab.id === requestedTab)) {
      setActiveTab(requestedTab as TabId);
    }
    if (requestedAction && ["edit", "status", "password", "invite"].includes(requestedAction)) {
      setActionMode(requestedAction as ActionMode);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!canOpenPage || !Number.isFinite(userId)) {
      return;
    }

    let active = true;
    setLoading(true);
    setError("");

    const detailPromise = fetchUserDetails<UserDetailPayload>(userId);
    const loaders = canViewUsers
      ? Promise.all([
          detailPromise,
          fetchPermissionCatalog<PermissionCatalogModule[]>(),
          fetchPermissionTemplates<PermissionTemplate[]>(),
        ])
      : Promise.all([
          detailPromise,
          Promise.resolve([] as PermissionCatalogModule[]),
          Promise.resolve([] as PermissionTemplate[]),
        ]);

    loaders
      .then(([detail, modules, roleTemplates]) => {
        if (!active) return;
        setRecord(detail);
        setEditForm({
          name: detail.name || "",
          username: detail.username || "",
          email: detail.email || "",
          phone: detail.phone || "",
          department: detail.department || "",
          jobTitle: detail.jobTitle || "",
          notes: detail.notes || "",
        });
        setStatusValue(resolveStatusKey(detail.accountStatus || ""));
        setCatalog(Array.isArray(modules) ? modules : []);
        setTemplates(Array.isArray(roleTemplates) ? roleTemplates : []);
        setSelectedKeys(detail.effectivePermissionKeys ?? []);
      })
      .catch((fetchError) => {
        if (!active) return;
        setError(fetchError instanceof Error ? fetchError.message : "���� ����� ������ ��������.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canOpenPage, canViewUsers, userId]);

  useEffect(() => {
    if (!canViewAllowanceTab || activeTab !== "allowances" || !Number.isFinite(userId)) {
      return;
    }

    let active = true;
    setAllowancesLoading(true);
    setAllowancesError("");

    void fetchUserAllowances<UserAllowancesPayload>(userId)
      .then((payload) => {
        if (!active) return;
        setAllowancesData(payload);
      })
      .catch((fetchError) => {
        if (!active) return;
        setAllowancesData(null);
        setAllowancesError(fetchError instanceof Error ? fetchError.message : "���� ����� ����� ������.");
      })
      .finally(() => {
        if (active) setAllowancesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, canViewAllowanceTab, userId]);

  const roleKeys = record?.rolePermissionKeys ?? [];
  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === selectedTemplateId) ?? null,
    [selectedTemplateId, templates],
  );
  const visibleTabs = canViewUsers ? tabs : tabs.filter((tab) => tab.id === "overview" || tab.id === "allowances");
  const isProtectedTarget =
    record?.roleDefinition?.name === OWNER_ROLE || record?.roleDefinition?.name === MANAGER_ROLE;
  const canEditTarget =
    !!record &&
    canManagePermissions &&
    (record.roleDefinition?.name !== OWNER_ROLE || user?.role === OWNER_ROLE) &&
    (record.roleDefinition?.name !== MANAGER_ROLE || user?.role === OWNER_ROLE || user?.role === MANAGER_ROLE);

  const handleTogglePermission = (key: string, checked: boolean) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return Array.from(next).sort();
    });
  };

  const applyTemplate = () => {
    if (!selectedTemplate) {
      setPermissionsNotice("���� ������ ����� �������.");
      return;
    }
    setSelectedKeys(selectedTemplate.permissionKeys);
    setPermissionsNotice(`�� ����� ���� ${selectedTemplate.name} ���� ��������.`);
  };

  const resetToRole = async () => {
    if (!record) return;
    setSavingPermissions(true);
    setPermissionsNotice("");

    try {
      const payload = await patchUserPermissions<{ effectiveKeys?: string[] }>(record.id, {
        resetToRole: true,
      });
      const effectiveKeys = payload?.effectiveKeys ?? roleKeys;
      setSelectedKeys(effectiveKeys);
      setRecord((current) =>
        current
          ? {
              ...current,
              effectivePermissionKeys: effectiveKeys,
              userOverride: null,
            }
          : current,
      );
      setPermissionsNotice("��� ����� ��������� ��� ������� ����� �����.");
      toast.success("��� �������", "��� �������� ��� ������� ���� ��������.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "���� ����� ��������� ��� �����.";
      setPermissionsNotice(message);
      toast.error("���� ����� ���������", message);
    } finally {
      setSavingPermissions(false);
    }
  };

  const savePermissions = async () => {
    if (!record) return;
    setSavingPermissions(true);
    setPermissionsNotice("");

    try {
      const roleSet = new Set(roleKeys);
      const selectedSet = new Set(selectedKeys);
      const grants = Array.from(selectedSet).filter((key) => !roleSet.has(key));
      const revokes = Array.from(roleSet).filter((key) => !selectedSet.has(key));

      const payload = await patchUserPermissions<{
        override?: { grants: string[]; revokes: string[]; updatedAt: string } | null;
        effectiveKeys?: string[];
      }>(record.id, { grants, revokes });

      const effectiveKeys = payload?.effectiveKeys ?? selectedKeys;
      setSelectedKeys(effectiveKeys);
      setRecord((current) =>
        current
          ? {
              ...current,
              effectivePermissionKeys: effectiveKeys,
              userOverride: payload?.override ?? {
                grants,
                revokes,
                updatedAt: new Date().toISOString(),
              },
            }
          : current,
      );
      setPermissionsNotice("�� ��� ����� ��������� �����.");
      toast.success("�� ��� ���������", "����� ������� �������� �����.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "���� ��� ���������.";
      setPermissionsNotice(message);
      toast.error("���� ��� ���������", message);
    } finally {
      setSavingPermissions(false);
    }
  };

  const reloadRecord = async () => {
    const detail = await fetchUserDetails<UserDetailPayload>(userId);
    setRecord(detail);
    setEditForm({
      name: detail.name || "",
      username: detail.username || "",
      email: detail.email || "",
      phone: detail.phone || "",
      department: detail.department || "",
      jobTitle: detail.jobTitle || "",
      notes: detail.notes || "",
    });
    setStatusValue(resolveStatusKey(detail.accountStatus || ""));
    setSelectedKeys(detail.effectivePermissionKeys ?? []);
  };

  const submitAction = async () => {
    if (!record || !actionMode) return;
    setActionLoading(true);
    setActionMessage("");

    try {
      if (actionMode === "edit") {
        await updateUser(record.id, editForm);
        await reloadRecord();
        setActionMessage("�� ����� ������ �������� �����.");
      }

      if (actionMode === "status") {
        await patchUserStatus(record.id, { status: statusValue });
        await reloadRecord();
        setActionMessage("�� ����� ���� ������ �����.");
      }

      if (actionMode === "password") {
        const result = await resetUserPassword<{ mode?: string; inviteLink?: string; inviteExpiresAt?: string }>(record.id, {
          mode: passwordMode,
          temporaryPassword,
        });
        if (passwordMode === "invite" && result?.inviteLink) {
          setLatestInviteLink(result.inviteLink);
          setLatestInviteExpiry(result.inviteExpiresAt || "");
          setActionMessage("�� ����� ���� ����� ����� ���� ������.");
        } else {
          setActionMessage("��� ����� ����� ���� ������ ������� �����.");
        }
        await reloadRecord();
      }

      if (actionMode === "invite") {
        const result = await createUserInviteLink<{ inviteLink?: string; inviteExpiresAt?: string }>(record.id);
        setLatestInviteLink(result?.inviteLink || "");
        setLatestInviteExpiry(result?.inviteExpiresAt || "");
        setActionMessage("�� ����� ���� ������ �����.");
        await reloadRecord();
      }

      toast.success("�� �����", "������ ������� �����.");
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "���� ����� �������.";
      setActionMessage(message);
      toast.error("���� ����� �������", message);
    } finally {
      setActionLoading(false);
    }
  };

  const copyInviteLink = async () => {
    if (!latestInviteLink) return;
    try {
      await navigator.clipboard.writeText(latestInviteLink);
      toast.success("�� ��� ������", "���� ���� ������ �� �������.");
    } catch {
      toast.error("���� �����", "�� ����� ������� �� ��� ������.");
    }
  };

  return (
    <ProtectedPage section="dashboard">
      <div className="page-shell space-y-8">
        {!canOpenPage ? (
          <PermissionDeniedCard />
        ) : (
          <>
            <section className="hero-panel p-6 lg:p-8">
              <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div className="max-w-4xl">
                  <p className="text-sm font-bold text-[var(--accent-strong)]">��� ������</p>
                  <h1 className="mt-3 text-3xl font-black text-white md:text-5xl">{record?.name || "������ ��������"}</h1>
                  <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                    ���� ����� ������ ����� ��� ������ ������ ���������� ������� ������ ������ ������� �������ʡ �� ����� ����� ��� �����.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canEditDetails ? (
                    <button type="button" onClick={() => setActionMode("edit")} className={secondaryButtonClassName}>
                      ����� ��������
                    </button>
                  ) : null}
                  {canManagePermissions ? (
                    <button type="button" onClick={() => setActiveTab("permissions")} className={secondaryButtonClassName}>
                      ����� ���������
                    </button>
                  ) : null}
                  {canResetPassword ? (
                    <button type="button" onClick={() => setActionMode("password")} className={secondaryButtonClassName}>
                      ����� ���� ������
                    </button>
                  ) : null}
                  {canChangeStatus ? (
                    <button type="button" onClick={() => setActionMode("status")} className={secondaryButtonClassName}>
                      ����� ������
                    </button>
                  ) : null}
                  {canCreateAllowanceHere ? (
                    <button type="button" onClick={() => setIsAllowanceModalOpen(true)} className={primaryButtonClassName}>
                      ����� ����
                    </button>
                  ) : null}
                  <Link href="/users" className={secondaryButtonClassName}>
                    ������
                  </Link>
                </div>
              </div>
            </section>

            {loading ? <LoadingBlock label="���� ����� ��� ��������..." /> : null}
            {error ? <ErrorBanner message={error} /> : null}

            {!loading && !error && record ? (
              <>
                <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                  <InfoCard label="�����" value={record.role} />
                  <InfoCard label="������" value={record.accountStatus || "��� ����"} />
                  <InfoCard label="�����" value={record.department || "��� ����"} />
                  <InfoCard label="��� ����" value={formatDate(record.lastLoginAt)} />
                  <InfoCard label="����� �������" value={formatDate(record.createdAt)} />
                </section>

                <section className="glass-panel p-4">
                  <div className="flex flex-wrap gap-2">
                    {visibleTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={activeTab === tab.id ? primaryButtonClassName : secondaryButtonClassName}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </section>

                {activeTab === "overview" ? (
                  <section className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
                    <section className="glass-panel p-6">
                      <h2 className="text-2xl font-black text-white">������ ������</h2>
                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <InfoCard label="����� ������" value={record.name} />
                        <InfoCard label="��� ��������" value={record.username} />
                        <InfoCard label="������" value={record.email || "��� ����"} />
                        <InfoCard label="������" value={record.phone || "��� ����"} />
                        <InfoCard label="�������" value={record.jobTitle || "��� ����"} />
                        <InfoCard label="�����" value={record.department || "��� ����"} />
                        <InfoCard label="����� ����� ���� ������" value={record.mustChangePassword ? "���" : "��"} />
                        <InfoCard label="������� ��������" value={String(record.permissionsSummary?.readableCount ?? 0)} />
                      </div>
                    </section>

                    <section className="space-y-6">
                      <div className="glass-panel p-6">
                        <h2 className="text-2xl font-black text-white">����� ����������</h2>
                        <div className="mt-4 grid gap-4">
                          <InfoCard label="����� ������" value={record.roleDefinition?.name || record.role} />
                          <InfoCard label="������� �����" value={String(record.rolePermissionKeys?.length ?? 0)} />
                          <InfoCard label="������ ����" value={String(record.userOverride?.grants?.length ?? 0)} />
                          <InfoCard label="���� ����" value={String(record.userOverride?.revokes?.length ?? 0)} />
                        </div>
                        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
                          {record.roleDefinition?.description || "�� ���� ��� ����� ���� �����."}
                        </p>
                      </div>

                      <div className="glass-panel p-6">
                        <div className="flex items-center justify-between gap-3">
                          <h2 className="text-2xl font-black text-white">��� ����</h2>
                          <Link href={`/audit-log?userId=${record.id}`} className={secondaryButtonClassName}>
                            ��� ����� ������
                          </Link>
                        </div>
                        {(record.recentActivity ?? []).length === 0 ? (
                          <p className="mt-4 text-sm text-[var(--muted)]">�� ���� ���� ����</p>
                        ) : (
                          <div className="mt-4 space-y-3">
                            {(record.recentActivity ?? []).slice(0, 5).map((entry) => (
                              <div key={entry.id} className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "�� ���� ��� �����"}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                  </section>
                ) : null}

                {activeTab === "permissions" ? (
                  <section className="space-y-5">
                    <div className="glass-panel p-6">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                          <h2 className="text-2xl font-black text-white">������ ��������� ��� �������</h2>
                          <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                            ��������� �������� ���� �� ����ѡ ����� ������� �������� ���� ��� ����� ����� ������.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {record.roleDefinition ? (
                            <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs font-black text-cyan-100">
                              ����� ������: {record.roleDefinition.name}
                            </span>
                          ) : null}
                          {isProtectedTarget ? (
                            <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-black text-amber-100">
                              ���� ����
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-6 grid gap-4 xl:grid-cols-[1fr_auto_auto_auto]">
                        <select
                          value={selectedTemplateId}
                          onChange={(event) => setSelectedTemplateId(event.target.value)}
                          className={fieldClassName}
                          disabled={!canEditTarget}
                        >
                          <option value="">���� ���� ������� �������</option>
                          {templates.map((template) => (
                            <option key={template.id} value={template.id}>
                              {template.name}
                            </option>
                          ))}
                        </select>
                        <button type="button" onClick={applyTemplate} disabled={!canEditTarget} className={primaryButtonClassName}>
                          ����� ����
                        </button>
                        <button type="button" onClick={resetToRole} disabled={!canEditTarget || savingPermissions} className={secondaryButtonClassName}>
                          ����� �������� �����
                        </button>
                        <button type="button" onClick={savePermissions} disabled={!canEditTarget || savingPermissions} className={primaryButtonClassName}>
                          {savingPermissions ? "���� �����..." : "��� ���������"}
                        </button>
                      </div>

                      {!canEditTarget ? (
                        <p className="mt-4 text-sm text-amber-200">
                          {isProtectedTarget
                            ? "�� ���� ����� ��� ������ ������ ��� �� ��� ������ ����."
                            : "��� ���� ������ ������ ������� ��� ��������."}
                        </p>
                      ) : null}

                      {permissionsNotice ? (
                        <div className="mt-4 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">
                          {permissionsNotice}
                        </div>
                      ) : null}
                    </div>

                    <div className="grid gap-5 xl:grid-cols-2">
                      {catalog.map((module) => (
                        <PermissionCard
                          key={module.key}
                          title={module.label}
                          description={module.description}
                          permissions={module.permissions}
                          selectedKeys={selectedKeys}
                          roleKeys={roleKeys}
                          readOnly={!canEditTarget}
                          onToggle={handleTogglePermission}
                          onSelectAll={() =>
                            setSelectedKeys((current) =>
                              Array.from(new Set([...current, ...module.permissions.map((item) => item.key)])).sort(),
                            )
                          }
                          onClearAll={() =>
                            setSelectedKeys((current) =>
                              current.filter((key) => !module.permissions.some((item) => item.key === key)),
                            )
                          }
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                {activeTab === "activity" ? (
                  <section className="glass-panel p-6">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-2xl font-black text-white">��� 20 ����</h2>
                      <Link href={`/audit-log?userId=${record.id}`} className={secondaryButtonClassName}>
                        ��� ����� ������
                      </Link>
                    </div>
                    {(record.recentActivity ?? []).length === 0 ? (
                      <EmptyState title="�� ���� ���� ����" description="�� ��� ������ ��� ������ ����� ���� ��������." />
                    ) : (
                      <div className="mt-5 space-y-3">
                        {(record.recentActivity ?? []).map((entry) => (
                          <article key={entry.id} className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">{entry.details || "�� ���� ��� �����"}</p>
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
                  <section className="space-y-5">
                    {!canViewAllowanceTab ? (
                      <section className="glass-panel p-8">
                        <h2 className="text-2xl font-black text-white">������� ��������</h2>
                        <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">��� ���� ������ ���� ����� ��� ������.</p>
                      </section>
                    ) : (
                      <>
                        <section className="glass-panel p-6">
                          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                            <div>
                              <h2 className="text-2xl font-black text-white">������� ��������</h2>
                              <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                                ��� ��� ������ ��� ������ ��ء �� ���� ���� ����� ����� �� ����� ������ ���������.
                              </p>
                            </div>
                            {canCreateAllowanceHere ? (
                              <button type="button" onClick={() => setIsAllowanceModalOpen(true)} className={primaryButtonClassName}>
                                ����� ����
                              </button>
                            ) : null}
                          </div>
                        </section>

                        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                          <InfoCard label="������ ��� �����" value={formatCurrency(allowancesData?.summary.monthTotal ?? 0)} />
                          <InfoCard label="������ �����" value={formatCurrency(allowancesData?.summary.yearTotal ?? 0)} />
                          <InfoCard label="��� ����� �����" value={String(allowancesData?.summary.monthCount ?? 0)} />
                          <InfoCard label="��� ����� �����" value={String(allowancesData?.summary.yearCount ?? 0)} />
                        </section>

                        <section className="glass-panel p-6">
                          {allowancesLoading ? <LoadingBlock label="���� ����� ����� ������..." /> : null}
                          {allowancesError ? <ErrorBanner message={allowancesError} /> : null}
                          {!allowancesLoading && !allowancesError && !(allowancesData?.records.length) ? (
                            <EmptyState title="�� ���� ����� �����" description="�� ��� ������ ��� �� ���� ���� ���� ������ ��� ����." />
                          ) : null}
                          {!allowancesLoading && !allowancesError && (allowancesData?.records.length ?? 0) > 0 ? (
                            <div className="space-y-4">
                              {(allowancesData?.records ?? []).slice(0, 20).map((allowance) => (
                                <article key={allowance.id} className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                      <p className="font-black text-white">{formatCurrency(allowance.amount)}</p>
                                      <p className="mt-2 text-sm text-[var(--muted)]">{formatDate(allowance.receivedAt)}</p>
                                    </div>
                                    <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-black text-cyan-100">
                                      {getEmployeeAllowanceSourceLabel(allowance.sourceType)}
                                    </span>
                                  </div>
                                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                                    <InfoCard label="�� ���� �������" value={allowance.createdByName || "��� ����"} />
                                    <InfoCard label="������" value={allowance.sourceName || "��� ����"} />
                                  </div>
                                  <p className="mt-4 text-sm leading-7 text-[var(--muted)]">{allowance.notes || "�� ���� �������"}</p>
                                </article>
                              ))}
                            </div>
                          ) : null}
                        </section>
                      </>
                    )}
                  </section>
                ) : null}

                {activeTab === "security" ? (
                  <section className="grid gap-6 xl:grid-cols-[1fr_.9fr]">
                    <section className="glass-panel p-6">
                      <h2 className="text-2xl font-black text-white">������ ��������</h2>
                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <InfoCard label="���� ������" value={record.accountStatus || "��� ����"} />
                        <InfoCard label="��� ����� ���� ������" value={record.mustChangePassword ? "���" : "��"} />
                        <InfoCard label="���� ������" value={record.inviteSummary ? "���" : "��"} />
                        <InfoCard label="��� ������ �������" value={record.inviteSummary?.type || "�� ����"} />
                        <InfoCard label="������ ������" value={record.inviteSummary ? formatDate(record.inviteSummary.expiresAt) : "�� ����"} />
                        <InfoCard label="����� ������" value={record.inviteSummary ? formatDate(record.inviteSummary.createdAt) : "�� ����"} />
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        {canResetPassword ? (
                          <>
                            <button type="button" onClick={() => setActionMode("password")} className={secondaryButtonClassName}>
                              ����� ����� ���� ������
                            </button>
                            <button type="button" onClick={() => setActionMode("invite")} className={secondaryButtonClassName}>
                              ����� ���� ����
                            </button>
                          </>
                        ) : null}
                        {canChangeStatus ? (
                          <button type="button" onClick={() => setActionMode("status")} className={secondaryButtonClassName}>
                            ����� ���� ������
                          </button>
                        ) : null}
                      </div>
                    </section>

                    <section className="glass-panel p-6">
                      <h2 className="text-2xl font-black text-white">����� ������� ������ �������</h2>
                      {latestInviteLink ? (
                        <div className="mt-5 space-y-4">
                          <div className="rounded-[1.3rem] border border-cyan-400/20 bg-cyan-400/10 p-4 text-sm font-bold text-cyan-100">
                            {latestInviteLink}
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <InfoCard label="����� ��" value={latestInviteExpiry ? formatDate(latestInviteExpiry) : "��� ����"} />
                            <InfoCard label="����� ������" value={passwordMode === "invite" || actionMode === "invite" ? "����" : "����� �����"} />
                          </div>
                          <button type="button" onClick={() => void copyInviteLink()} className={primaryButtonClassName}>
                            ��� ������
                          </button>
                        </div>
                      ) : (
                        <EmptyState
                          title="�� ���� ���� ����"
                          description="��� ����� ���� �� ���� ����� ����� ����� ��� �� ����� �������� ����� �����."
                        />
                      )}
                    </section>
                  </section>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>

      {actionMode && record ? (
        <ActionModal
          mode={actionMode}
          loading={actionLoading}
          message={actionMessage}
          editForm={editForm}
          statusValue={statusValue}
          passwordMode={passwordMode}
          temporaryPassword={temporaryPassword}
          latestInviteLink={latestInviteLink}
          latestInviteExpiry={latestInviteExpiry}
          onClose={() => {
            setActionMode("");
            setActionMessage("");
            setTemporaryPassword("");
            setLatestInviteLink("");
            setLatestInviteExpiry("");
          }}
          onEditFormChange={setEditForm}
          onStatusChange={setStatusValue}
          onPasswordModeChange={setPasswordMode}
          onTemporaryPasswordChange={setTemporaryPassword}
          onSubmit={() => void submitAction()}
          onCopyInviteLink={() => void copyInviteLink()}
        />
      ) : null}

      <EmployeeAllowanceModal
        key={`user-allowance-${record?.id ?? "none"}-${isAllowanceModalOpen ? "open" : "closed"}`}
        open={isAllowanceModalOpen}
        onClose={() => setIsAllowanceModalOpen(false)}
        employees={record ? [{ id: record.id, name: record.name, role: record.role }] : []}
        fixedEmployeeId={record?.id}
        fixedEmployeeName={record?.name}
        onSaved={(saved) => {
          setAllowancesData((current) =>
            current
              ? {
                  ...current,
                  records: [saved, ...current.records],
                  summary: {
                    ...current.summary,
                    monthTotal: current.summary.monthTotal + saved.amount,
                    monthCount: current.summary.monthCount + 1,
                    yearTotal: current.summary.yearTotal + saved.amount,
                    yearCount: current.summary.yearCount + 1,
                  },
                }
              : current,
          );
          toast.success("�� ����� ������", "���� ����� ������ �� ����� ������� ��������.");
        }}
      />
    </ProtectedPage>
  );
}

function ActionModal({
  mode,
  loading,
  message,
  editForm,
  statusValue,
  passwordMode,
  temporaryPassword,
  latestInviteLink,
  latestInviteExpiry,
  onClose,
  onEditFormChange,
  onStatusChange,
  onPasswordModeChange,
  onTemporaryPasswordChange,
  onSubmit,
  onCopyInviteLink,
}: {
  mode: ActionMode;
  loading: boolean;
  message: string;
  editForm: {
    name: string;
    username: string;
    email: string;
    phone: string;
    department: string;
    jobTitle: string;
    notes: string;
  };
  statusValue: string;
  passwordMode: "temporary" | "invite";
  temporaryPassword: string;
  latestInviteLink: string;
  latestInviteExpiry: string;
  onClose: () => void;
  onEditFormChange: React.Dispatch<
    React.SetStateAction<{
      name: string;
      username: string;
      email: string;
      phone: string;
      department: string;
      jobTitle: string;
      notes: string;
    }>
  >;
  onStatusChange: (value: string) => void;
  onPasswordModeChange: (value: "temporary" | "invite") => void;
  onTemporaryPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onCopyInviteLink: () => void;
}) {
  const title =
    mode === "edit"
      ? "����� ������ ��������"
      : mode === "status"
        ? "����� ���� ������"
        : mode === "password"
          ? "����� ����� ���� ������"
          : "����� ���� ����";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(760px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-black text-white">{title}</h2>
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              �����
            </button>
          </div>

          {message ? (
            <div className="mt-4 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">
              {message}
            </div>
          ) : null}

          {mode === "edit" ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label="الاسم الكامل">
                <input value={editForm.name} onChange={(event) => onEditFormChange((current) => ({ ...current, name: event.target.value }))} className={fieldClassName} />
              </Field>
              <Field label="اسم المستخدم">
                <input value={editForm.username} onChange={(event) => onEditFormChange((current) => ({ ...current, username: event.target.value }))} className={fieldClassName} dir="ltr" />
              </Field>
              <Field label="البريد الإلكتروني">
                <input value={editForm.email} onChange={(event) => onEditFormChange((current) => ({ ...current, email: event.target.value }))} className={fieldClassName} />
              </Field>
              <Field label="رقم الهاتف">
                <input value={editForm.phone} onChange={(event) => onEditFormChange((current) => ({ ...current, phone: event.target.value }))} className={fieldClassName} />
              </Field>
              <Field label="القسم">
                <input value={editForm.department} onChange={(event) => onEditFormChange((current) => ({ ...current, department: event.target.value }))} className={fieldClassName} />
              </Field>
              <Field label="�������">
                <input value={editForm.jobTitle} onChange={(event) => onEditFormChange((current) => ({ ...current, jobTitle: event.target.value }))} className={fieldClassName} />
              </Field>
              <Field label="�������">
                <textarea value={editForm.notes} onChange={(event) => onEditFormChange((current) => ({ ...current, notes: event.target.value }))} className={`${fieldClassName} min-h-28`} />
              </Field>
            </div>
          ) : null}

          {mode === "status" ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {[
                { key: "active", label: "���" },
                { key: "suspended", label: "�����" },
                { key: "pending", label: "������� �������" },
                { key: "locked", label: "���� ������" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onStatusChange(item.key)}
                  className={statusValue === item.key ? primaryButtonClassName : secondaryButtonClassName}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {mode === "password" ? (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onPasswordModeChange("temporary")}
                  className={passwordMode === "temporary" ? primaryButtonClassName : secondaryButtonClassName}
                >
                  ���� ���� �����
                </button>
                <button
                  type="button"
                  onClick={() => onPasswordModeChange("invite")}
                  className={passwordMode === "invite" ? primaryButtonClassName : secondaryButtonClassName}
                >
                  ���� ����� �����
                </button>
              </div>

              {passwordMode === "temporary" ? (
                <Field label="���� ������ �������">
                  <input
                    type="password"
                    value={temporaryPassword}
                    onChange={(event) => onTemporaryPasswordChange(event.target.value)}
                    className={fieldClassName}
                  />
                </Field>
              ) : (
                <p className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm leading-7 text-[var(--muted)]">
                  ���� ����� ���� ����� ����� ���� ���� 7 ���� ����� ���� ��� ������ �� ��� �������.
                </p>
              )}

              {latestInviteLink ? (
                <div className="rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 p-4">
                  <p className="text-sm font-bold text-cyan-100">{latestInviteLink}</p>
                  <p className="mt-2 text-xs text-cyan-200">����� ��: {latestInviteExpiry ? formatDate(latestInviteExpiry) : "��� ����"}</p>
                  <button type="button" onClick={onCopyInviteLink} className="mt-3 inline-flex rounded-full border border-cyan-300/30 px-4 py-2 text-xs font-black text-cyan-50">
                    ��� ������
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {mode === "invite" ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm leading-7 text-[var(--muted)]">
                ���� ����� ���� ���� ������ ���� ������ ������ �����ȡ �� ����� ����� ������ ������ �������� ����.
              </p>
              {latestInviteLink ? (
                <div className="rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 p-4">
                  <p className="text-sm font-bold text-cyan-100">{latestInviteLink}</p>
                  <p className="mt-2 text-xs text-cyan-200">����� ��: {latestInviteExpiry ? formatDate(latestInviteExpiry) : "��� ����"}</p>
                  <button type="button" onClick={onCopyInviteLink} className="mt-3 inline-flex rounded-full border border-cyan-300/30 px-4 py-2 text-xs font-black text-cyan-50">
                    ��� ������
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              �����
            </button>
            <button type="button" onClick={onSubmit} disabled={loading} className={primaryButtonClassName}>
              {loading ? "���� �����..." : "���"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PermissionDeniedCard() {
  return (
    <section className="glass-panel p-8">
      <h1 className="text-3xl font-black text-white">����� ���������� ����������</h1>
      <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">��� ���� ������ ������ ��� ����� ����������.</p>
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

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-base font-black text-white">{value}</p>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-[1.4rem] border border-rose-400/20 bg-rose-400/10 px-5 py-4 text-sm font-bold text-rose-100">
      {message}
    </div>
  );
}

function resolveStatusKey(status: string) {
  const lower = status.toLowerCase();
  if (lower.includes("�����") || lower.includes("suspended")) return "suspended";
  if (lower.includes("����") || lower.includes("locked")) return "locked";
  if (lower.includes("������") || lower.includes("pending") || lower.includes("����")) return "pending";
  return "active";
}

function formatDate(value?: string | null) {
  if (!value) return "��� ����";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "��� ����";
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
