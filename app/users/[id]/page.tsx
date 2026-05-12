"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
  fetchUserDetails,
  fetchUserAllowances,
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

type TabId = "overview" | "permissions" | "activity" | "allowances";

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
  { id: "overview", label: "نظرة عامة" },
  { id: "permissions", label: "الصلاحيات" },
  { id: "activity", label: "النشاط" },
  { id: "allowances", label: "مبالغ الموظف" },
];

export default function UserDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const userId = Number(resolvedParams.id);
  const { user } = useCurrentUser();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [record, setRecord] = useState<UserDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([]);
  const [templates, setTemplates] = useState<PermissionTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [permissionsNotice, setPermissionsNotice] = useState("");
  const [actionMode, setActionMode] = useState<"" | "edit" | "status" | "password" | "invite">("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
    jobTitle: "",
    notes: "",
  });
  const [statusValue, setStatusValue] = useState("active");
  const [passwordMode, setPasswordMode] = useState<"temporary" | "invite">("temporary");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [allowancesData, setAllowancesData] = useState<UserAllowancesPayload | null>(null);
  const [allowancesLoading, setAllowancesLoading] = useState(false);
  const [allowancesError, setAllowancesError] = useState("");
  const [isAllowanceModalOpen, setIsAllowanceModalOpen] = useState(false);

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

  const isProtectedTarget =
    record?.roleDefinition?.name === OWNER_ROLE || record?.roleDefinition?.name === MANAGER_ROLE;
  const canEditTarget =
    !!record &&
    canManagePermissions &&
    (record.roleDefinition?.name !== OWNER_ROLE || user?.role === OWNER_ROLE) &&
    (record.roleDefinition?.name !== MANAGER_ROLE || user?.role === OWNER_ROLE || user?.role === MANAGER_ROLE);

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
      : Promise.all([detailPromise, Promise.resolve([] as PermissionCatalogModule[]), Promise.resolve([] as PermissionTemplate[])]);

    loaders
      .then(([detail, modules, roleTemplates]) => {
        if (!active) {
          return;
        }
        setRecord(detail);
        setEditForm({
          name: detail.name || "",
          email: detail.email || "",
          phone: detail.phone || "",
          department: detail.department || "",
          jobTitle: detail.jobTitle || "",
          notes: detail.notes || "",
        });
        setCatalog(Array.isArray(modules) ? modules : []);
        setTemplates(Array.isArray(roleTemplates) ? roleTemplates : []);
        setSelectedKeys(detail.effectivePermissionKeys ?? []);
      })
      .catch((fetchError) => {
        if (!active) {
          return;
        }
        setError(
          fetchError instanceof Error ? fetchError.message : "تعذر تحميل بيانات المستخدم.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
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
        setAllowancesError(
          fetchError instanceof Error ? fetchError.message : "تعذر تحميل مبالغ الموظف.",
        );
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

  const handleTogglePermission = (key: string, checked: boolean) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return Array.from(next).sort();
    });
  };

  const applyTemplate = () => {
    if (!selectedTemplate) {
      setPermissionsNotice("اختر قالبًا أولًا لتطبيقه.");
      return;
    }
    setSelectedKeys(selectedTemplate.permissionKeys);
    setPermissionsNotice(`تم تحميل قالب ${selectedTemplate.name} داخل المعاينة.`);
  };

  const resetToRole = async () => {
    if (!record) {
      return;
    }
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
      setPermissionsNotice("تمت إعادة الصلاحيات إلى صلاحيات الدور بنجاح.");
    } catch (saveError) {
      setPermissionsNotice(
        saveError instanceof Error ? saveError.message : "تعذر إعادة الصلاحيات إلى الدور.",
      );
    } finally {
      setSavingPermissions(false);
    }
  };

  const savePermissions = async () => {
    if (!record) {
      return;
    }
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
      }>(record.id, {
        grants,
        revokes,
      });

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
      setPermissionsNotice("تم حفظ تخصيص صلاحيات المستخدم بنجاح.");
    } catch (saveError) {
      setPermissionsNotice(
        saveError instanceof Error ? saveError.message : "تعذر حفظ الصلاحيات.",
      );
    } finally {
      setSavingPermissions(false);
    }
  };

  const reloadRecord = async () => {
    const detail = await fetchUserDetails<UserDetailPayload>(userId);
    setRecord(detail);
    setEditForm({
      name: detail.name || "",
      email: detail.email || "",
      phone: detail.phone || "",
      department: detail.department || "",
      jobTitle: detail.jobTitle || "",
      notes: detail.notes || "",
    });
    setSelectedKeys(detail.effectivePermissionKeys ?? []);
  };

  const submitAction = async () => {
    if (!record) return;
    setActionLoading(true);
    setActionMessage("");
    try {
      if (actionMode === "edit") {
        await updateUser(record.id, editForm);
        await reloadRecord();
        setActionMessage("تم تحديث بيانات المستخدم بنجاح.");
      }
      if (actionMode === "status") {
        await patchUserStatus(record.id, { status: statusValue });
        await reloadRecord();
        setActionMessage("تم تحديث حالة الحساب بنجاح.");
      }
      if (actionMode === "password") {
        const result = await resetUserPassword<{ inviteLink?: string; inviteExpiresAt?: string; ok?: boolean }>(record.id, {
          mode: passwordMode,
          temporaryPassword,
        });
        if (passwordMode === "invite" && result?.inviteLink) {
          setActionMessage(`تم إنشاء رابط إعادة تعيين: ${result.inviteLink}`);
        } else {
          setActionMessage("تمت إعادة تعيين كلمة المرور بنجاح.");
        }
      }
      if (actionMode === "invite") {
        const result = await createUserInviteLink<{ inviteLink?: string }>(record.id);
        setActionMessage(result?.inviteLink ? `تم إنشاء رابط الدعوة: ${result.inviteLink}` : "تم إنشاء رابط الدعوة.");
      }
      toast.success("تم الحفظ", "اكتملت العملية بنجاح.");
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "تعذر تنفيذ العملية.";
      setActionMessage(message);
      toast.error("تعذر تنفيذ العملية", message);
    } finally {
      setActionLoading(false);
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
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-4xl">
                  <p className="text-sm font-bold text-[var(--accent-strong)]">ملف مستخدم</p>
                  <h1 className="mt-3 text-3xl font-black md:text-5xl">
                    {record?.name || "تفاصيل المستخدم"}
                  </h1>
                  <p className="mt-4 leading-8 text-[var(--muted)]">
                    عرض منظم لبيانات الحساب والدور والحالة وآخر النشاط مع إدارة الصلاحيات
                    على مستوى الدور والتخصيص الفردي.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canEditDetails ? <button type="button" onClick={() => setActionMode("edit")} className={secondaryButtonClassName}>تعديل البيانات</button> : null}
                  {canChangeStatus ? <button type="button" onClick={() => setActionMode("status")} className={secondaryButtonClassName}>تعديل حالة الحساب</button> : null}
                  {canResetPassword ? <button type="button" onClick={() => setActionMode("password")} className={secondaryButtonClassName}>إعادة تعيين كلمة المرور</button> : null}
                  {canResetPassword ? <button type="button" onClick={() => setActionMode("invite")} className={secondaryButtonClassName}>إنشاء رابط دعوة</button> : null}
                  <Link href="/users" className={backLinkClassName}>
                    العودة إلى /users
                  </Link>
                </div>
              </div>
            </section>

            {actionMode ? (
              <section className="glass-panel p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-2xl font-black text-white">
                    {actionMode === "edit"
                      ? "تعديل بيانات المستخدم"
                      : actionMode === "status"
                        ? "تعديل حالة الحساب"
                        : actionMode === "password"
                          ? "إعادة تعيين كلمة المرور"
                          : "إنشاء رابط دعوة"}
                  </h2>
                  <button type="button" onClick={() => setActionMode("")} className={secondaryButtonClassName}>إغلاق</button>
                </div>

                {actionMode === "edit" ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="الاسم الكامل" className={fieldClassName} />
                    <input value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} placeholder="البريد" className={fieldClassName} />
                    <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} placeholder="الهاتف" className={fieldClassName} />
                    <input value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} placeholder="القسم" className={fieldClassName} />
                    <input value={editForm.jobTitle} onChange={(e) => setEditForm({ ...editForm, jobTitle: e.target.value })} placeholder="الوظيفة" className={fieldClassName} />
                    <textarea value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} placeholder="ملاحظات" className={`${fieldClassName} min-h-28 md:col-span-2`} />
                  </div>
                ) : null}

                {actionMode === "status" ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <select value={statusValue} onChange={(e) => setStatusValue(e.target.value)} className={fieldClassName}>
                      <option value="active">نشط</option>
                      <option value="suspended">موقوف</option>
                      <option value="pending">بانتظار التفعيل</option>
                      <option value="locked">مقفل مؤقتًا</option>
                    </select>
                  </div>
                ) : null}

                {actionMode === "password" ? (
                  <div className="mt-5 space-y-4">
                    <div className="flex flex-wrap gap-3">
                      <button type="button" onClick={() => setPasswordMode("temporary")} className={passwordMode === "temporary" ? primaryButtonClassName : secondaryButtonClassName}>كلمة مؤقتة</button>
                      <button type="button" onClick={() => setPasswordMode("invite")} className={passwordMode === "invite" ? primaryButtonClassName : secondaryButtonClassName}>رابط إعادة تعيين</button>
                    </div>
                    {passwordMode === "temporary" ? (
                      <input type="password" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} placeholder="كلمة المرور المؤقتة الجديدة" className={fieldClassName} />
                    ) : (
                      <p className="text-sm text-[var(--muted)]">سيتم إنشاء رابط إعادة تعيين صالح لمدة 7 أيام.</p>
                    )}
                  </div>
                ) : null}

                {actionMode === "invite" ? (
                  <p className="mt-5 text-sm text-[var(--muted)]">سيتم إنشاء أو إعادة إنشاء رابط دعوة صالح لتفعيل الحساب.</p>
                ) : null}

                {actionMessage ? <div className="mt-4 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">{actionMessage}</div> : null}

                <div className="mt-6">
                  <button type="button" onClick={() => void submitAction()} disabled={actionLoading} className={primaryButtonClassName}>
                    {actionLoading ? "جار الحفظ..." : "حفظ العملية"}
                  </button>
                </div>
              </section>
            ) : null}

            <section className="glass-panel p-4">
              <div className="flex flex-wrap gap-3">
                {visibleTabs.map((tab) => (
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
              <EmptyState
                title="المستخدم غير موجود"
                description="تعذر العثور على بيانات هذا المستخدم أو لم يعد متاحًا."
              />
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
                        <h2 className="text-2xl font-black text-white">ملخص الدور والتخصيص</h2>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <InfoCard label="صلاحيات الدور" value={String(roleKeys.length)} />
                          <InfoCard label="الصلاحيات الفعالة" value={String(selectedKeys.length)} />
                          <InfoCard
                            label="إضافات المستخدم"
                            value={String(record.userOverride?.grants?.length ?? 0)}
                          />
                          <InfoCard
                            label="عمليات السحب"
                            value={String(record.userOverride?.revokes?.length ?? 0)}
                          />
                        </div>
                        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
                          {record.roleDefinition?.description || "لا يوجد وصف محفوظ لهذا الدور."}
                        </p>
                      </div>

                      <div className="glass-panel p-6">
                        <h2 className="text-2xl font-black text-white">آخر نشاط</h2>
                        {(record.recentActivity ?? []).length === 0 ? (
                          <p className="mt-4 text-sm text-[var(--muted)]">لا يوجد نشاط حديث</p>
                        ) : (
                          <div className="mt-4 space-y-3">
                            {(record.recentActivity ?? []).slice(0, 5).map((entry) => (
                              <div
                                key={entry.id}
                                className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                              >
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">
                                  {entry.details || "لا يوجد وصف إضافي"}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                ) : null}

                {activeTab === "permissions" ? (
                  <section className="space-y-5">
                    <div className="glass-panel p-6">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                          <h2 className="text-2xl font-black text-white">بطاقات الصلاحيات حسب الوحدات</h2>
                          <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                            صلاحيات الدور الأساسية تظهر كأساس، ويمكن إضافة أو سحب صلاحيات من نفس
                            المستخدم دون تغيير الدور ذاته.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {record.roleDefinition ? (
                            <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs font-black text-cyan-100">
                              الدور الحالي: {record.roleDefinition.name}
                            </span>
                          ) : null}
                          {isProtectedTarget ? (
                            <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-black text-amber-100">
                              حساب محمي
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_auto_auto_auto]">
                        <select
                          value={selectedTemplateId}
                          onChange={(event) => setSelectedTemplateId(event.target.value)}
                          className={fieldClassName}
                          disabled={!canEditTarget}
                        >
                          <option value="">اختر قالب صلاحيات لتطبيقه</option>
                          {templates.map((template) => (
                            <option key={template.id} value={template.id}>
                              {template.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={applyTemplate}
                          disabled={!canEditTarget}
                          className={primaryButtonClassName}
                        >
                          تطبيق قالب دور
                        </button>
                        <button
                          type="button"
                          onClick={resetToRole}
                          disabled={!canEditTarget || savingPermissions}
                          className={secondaryButtonClassName}
                        >
                          إعادة إلى صلاحيات الدور
                        </button>
                        <button
                          type="button"
                          onClick={savePermissions}
                          disabled={!canEditTarget || savingPermissions}
                          className={primaryButtonClassName}
                        >
                          {savingPermissions ? "جار الحفظ..." : "حفظ التغييرات"}
                        </button>
                      </div>

                      {!canEditTarget ? (
                        <p className="mt-4 text-sm text-amber-200">
                          {isProtectedTarget
                            ? "لا يمكن تعديل هذا الحساب المحمي إلا من جهة إدارية أعلى."
                            : "ليس لديك صلاحية لتعديل صلاحيات هذا المستخدم."}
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
                    <h2 className="text-2xl font-black text-white">آخر 20 نشاط</h2>
                    {(record.recentActivity ?? []).length === 0 ? (
                      <EmptyState
                        title="لا يوجد نشاط حديث"
                        description="لم يتم العثور على عمليات حديثة لهذا المستخدم."
                      />
                    ) : (
                      <div className="mt-5 space-y-3">
                        {(record.recentActivity ?? []).map((entry) => (
                          <article
                            key={entry.id}
                            className="rounded-[1.3rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-black text-white">{entry.action}</p>
                                <p className="mt-1 text-sm text-[var(--muted)]">{entry.module}</p>
                                <p className="mt-2 text-sm text-[var(--text-primary)]">
                                  {entry.details || "لا يوجد وصف إضافي"}
                                </p>
                              </div>
                              <div className="text-left text-xs text-[var(--muted)]">
                                {formatDate(entry.createdAt)}
                              </div>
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
                        <h2 className="text-2xl font-black text-white">المبالغ المستلمة</h2>
                        <p className="mt-4 max-w-3xl leading-8 text-[var(--muted)]">
                          ليس لديك صلاحية لعرض مبالغ هذا الموظف.
                        </p>
                      </section>
                    ) : (
                      <>
                        <section className="glass-panel p-6">
                          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                            <div>
                              <h2 className="text-2xl font-black text-white">المبالغ المستلمة</h2>
                              <p className="mt-3 max-w-4xl leading-8 text-[var(--muted)]">
                                سجل خاص بالمبالغ التي استلمها هذا الموظف مع ملخص شهري وسنوي منفصل عن مالية المرضى والصيدلية.
                              </p>
                            </div>
                            {canCreateAllowanceHere && record ? (
                              <button
                                type="button"
                                onClick={() => setIsAllowanceModalOpen(true)}
                                className={primaryButtonClassName}
                              >
                                تسجيل مبلغ
                              </button>
                            ) : null}
                          </div>
                        </section>

                        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                          <InfoCard label="إجمالي هذا الشهر" value={formatCurrency(allowancesData?.summary.monthTotal ?? 0)} />
                          <InfoCard label="إجمالي السنة" value={formatCurrency(allowancesData?.summary.yearTotal ?? 0)} />
                          <InfoCard label="عدد سجلات الشهر" value={String(allowancesData?.summary.monthCount ?? 0)} />
                          <InfoCard label="عدد سجلات السنة" value={String(allowancesData?.summary.yearCount ?? 0)} />
                        </section>

                        <section className="glass-panel p-6">
                          {allowancesLoading ? <LoadingBlock label="جارٍ تحميل مبالغ الموظف..." /> : null}
                          {allowancesError ? <ErrorBanner message={allowancesError} /> : null}
                          {!allowancesLoading && !allowancesError && !(allowancesData?.records.length) ? (
                            <EmptyState title="لا توجد مبالغ مسجلة" description="لم يتم العثور على أي مبلغ مسجل لهذا الموظف حتى الآن." />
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
                                    <InfoCard label="من سجّل العملية" value={allowance.createdByName || "غير محدد"} />
                                    <InfoCard label="البيان" value={allowance.sourceName || "غير محدد"} />
                                  </div>
                                  <p className="mt-4 text-sm leading-7 text-[var(--muted)]">{allowance.notes || "لا توجد ملاحظات"}</p>
                                </article>
                              ))}
                            </div>
                          ) : null}
                        </section>
                      </>
                    )}
                  </section>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
      <EmployeeAllowanceModal
        key={`user-allowance-${record?.id ?? "none"}-${isAllowanceModalOpen ? "open" : "closed"}`}
        open={isAllowanceModalOpen}
        onClose={() => setIsAllowanceModalOpen(false)}
        employees={
          record
            ? [{ id: record.id, name: record.name, role: record.role }]
            : []
        }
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
        }}
      />
    </ProtectedPage>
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

function formatDate(value?: string | null) {
  if (!value) {
    return "غير محدد";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "غير محدد";
  }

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
  "rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClassName =
  "rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35 disabled:cursor-not-allowed disabled:opacity-60";

const backLinkClassName =
  "inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35";
