"use client";

import { useEffect, useMemo, useState } from "react";
import PermissionCard from "@/components/users/permission-card";
import {
  createUser,
  fetchPermissionCatalog,
  fetchPermissionTemplates,
  fetchRoles,
} from "@/lib/api-client";

type RoleRecord = {
  id: string;
  name: string;
  description: string;
  permissionKeys: string[];
  isProtected: boolean;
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
};

type CreatedResponse = {
  data: { id: number; name: string; username: string; role: string };
  meta?: {
    inviteLink?: string | null;
    inviteExpiresAt?: string | null;
    permissionKeys?: string[];
    passwordMode?: string;
  };
};

type WizardProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (payload: CreatedResponse) => void;
};

const steps = [
  "بيانات المستخدم",
  "الدور والقسم",
  "طريقة كلمة المرور",
  "الصلاحيات",
  "المراجعة والحفظ",
];

export default function UserCreateWizard({ open, onClose, onCreated }: WizardProps) {
  const [step, setStep] = useState(0);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [catalog, setCatalog] = useState<PermissionCatalogModule[]>([]);
  const [templates, setTemplates] = useState<PermissionTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [inviteInfo, setInviteInfo] = useState<{ link: string; expiresAt: string } | null>(null);
  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    phone: "",
    notes: "",
    role: "",
    department: "",
    jobTitle: "",
    accountStatus: "active",
    passwordMode: "temporary",
    temporaryPassword: "",
    confirmTemporaryPassword: "",
    permissionKeys: ["dashboard.view"] as string[],
  });

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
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
      .catch((fetchError) => {
        if (!active) return;
        setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل بيانات الإنشاء.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const selectedRole = useMemo(
    () => roles.find((role) => role.name === form.role) ?? null,
    [form.role, roles],
  );

  const summaryModules = useMemo(
    () => Array.from(new Set(form.permissionKeys.map((key) => key.split(".")[0]))),
    [form.permissionKeys],
  );

  if (!open) return null;

  const nextStep = () => {
    if (step === 0) {
      if (!form.name.trim() || !form.username.trim()) {
        setError("الاسم الكامل واسم المستخدم مطلوبان.");
        return;
      }
    }
    if (step === 1 && !form.role) {
      setError("اختر الدور قبل المتابعة.");
      return;
    }
    if (step === 2 && form.passwordMode === "temporary") {
      if (form.temporaryPassword.length < 8) {
        setError("كلمة المرور المؤقتة يجب ألا تقل عن 8 أحرف.");
        return;
      }
      if (form.temporaryPassword !== form.confirmTemporaryPassword) {
        setError("كلمتا المرور المؤقتتان غير متطابقتين.");
        return;
      }
    }
    setError("");
    setStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const applyTemplate = (permissionKeys: string[]) => {
    setForm((current) => ({ ...current, permissionKeys }));
  };

  const handleCreate = async () => {
    setSaving(true);
    setError("");
    try {
      const response = (await createUser({
        name: form.name,
        username: form.username,
        email: form.email,
        phone: form.phone,
        notes: form.notes,
        role: form.role,
        department: form.department,
        jobTitle: form.jobTitle,
        accountStatus: form.accountStatus,
        passwordMode: form.passwordMode,
        temporaryPassword: form.temporaryPassword,
        permissionKeys: form.permissionKeys,
      })) as CreatedResponse;

      if (response.meta?.inviteLink) {
        setInviteInfo({
          link: response.meta.inviteLink,
          expiresAt: response.meta.inviteExpiresAt || "",
        });
      }

      onCreated(response);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "تعذر إنشاء المستخدم.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto my-8 w-[min(1200px,94vw)] rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--accent-strong)]">إضافة مستخدم</p>
              <h2 className="mt-2 text-3xl font-black text-white">معالج إنشاء مستخدم جديد</h2>
            </div>
            <button type="button" onClick={onClose} className={secondaryButtonClassName}>
              إغلاق
            </button>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-5">
            {steps.map((label, index) => (
              <div
                key={label}
                className={`rounded-[1.2rem] border px-4 py-3 text-sm font-black ${
                  index === step
                    ? "border-[var(--accent)]/40 bg-[var(--accent)]/10 text-white"
                    : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--muted)]"
                }`}
              >
                {index + 1}. {label}
              </div>
            ))}
          </div>

          {loading ? <p className="mt-6 text-[var(--muted)]">جار تحميل البيانات...</p> : null}
          {error ? <div className="mt-6 rounded-[1.2rem] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm font-bold text-rose-100">{error}</div> : null}
          {inviteInfo ? (
            <div className="mt-6 rounded-[1.2rem] border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-100">
              رابط الدعوة: {inviteInfo.link}
            </div>
          ) : null}

          {!loading ? (
            <>
              {step === 0 ? (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="الاسم الكامل" className={fieldClassName} />
                  <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="اسم المستخدم" className={fieldClassName} />
                  <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="البريد الإلكتروني" className={fieldClassName} />
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="الهاتف" className={fieldClassName} />
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="ملاحظات" className={`${fieldClassName} md:col-span-2 min-h-28`} />
                </div>
              ) : null}

              {step === 1 ? (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, permissionKeys: roles.find((role) => role.name === e.target.value)?.permissionKeys ?? form.permissionKeys })} className={fieldClassName}>
                    <option value="">اختر الدور</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.name}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                  <select value={form.accountStatus} onChange={(e) => setForm({ ...form, accountStatus: e.target.value })} className={fieldClassName}>
                    <option value="active">نشط</option>
                    <option value="suspended">موقوف</option>
                    <option value="pending">بانتظار التفعيل</option>
                    <option value="locked">مقفل مؤقتًا</option>
                  </select>
                  <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="القسم" className={fieldClassName} />
                  <input value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} placeholder="الوظيفة" className={fieldClassName} />
                  {selectedRole ? (
                    <div className="md:col-span-2 rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                      <p className="font-black text-white">{selectedRole.name}</p>
                      <p className="mt-2">{selectedRole.description}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {step === 2 ? (
                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => setForm({ ...form, passwordMode: "temporary" })} className={form.passwordMode === "temporary" ? primaryButtonClassName : secondaryButtonClassName}>كلمة مرور مؤقتة</button>
                    <button type="button" onClick={() => setForm({ ...form, passwordMode: "invite" })} className={form.passwordMode === "invite" ? primaryButtonClassName : secondaryButtonClassName}>رابط دعوة</button>
                  </div>
                  {form.passwordMode === "temporary" ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <input type="password" value={form.temporaryPassword} onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })} placeholder="كلمة المرور المؤقتة" className={fieldClassName} />
                      <input type="password" value={form.confirmTemporaryPassword} onChange={(e) => setForm({ ...form, confirmTemporaryPassword: e.target.value })} placeholder="تأكيد كلمة المرور المؤقتة" className={fieldClassName} />
                    </div>
                  ) : (
                    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                      سيتم إنشاء رابط دعوة صالح لمدة 7 أيام لتعيين كلمة المرور وتفعيل الحساب.
                    </div>
                  )}
                </div>
              ) : null}

              {step === 3 ? (
                <div className="mt-6 space-y-5">
                  <div className="flex flex-wrap gap-2">
                    {templates.map((template) => (
                      <button key={template.id} type="button" onClick={() => applyTemplate(template.permissionKeys)} className={secondaryButtonClassName}>
                        {template.name}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-5 xl:grid-cols-2">
                    {catalog.map((module) => (
                      <PermissionCard
                        key={module.key}
                        title={module.label}
                        description={module.description}
                        permissions={module.permissions}
                        selectedKeys={form.permissionKeys}
                        roleKeys={selectedRole?.permissionKeys ?? []}
                        onToggle={(key, checked) => {
                          const next = new Set(form.permissionKeys);
                          if (checked) next.add(key);
                          else next.delete(key);
                          setForm({ ...form, permissionKeys: Array.from(next).sort() });
                        }}
                        onSelectAll={() =>
                          setForm({
                            ...form,
                            permissionKeys: Array.from(new Set([...form.permissionKeys, ...module.permissions.map((item) => item.key)])).sort(),
                          })
                        }
                        onClearAll={() =>
                          setForm({
                            ...form,
                            permissionKeys: form.permissionKeys.filter((key) => !module.permissions.some((item) => item.key === key)),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              {step === 4 ? (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <SummaryItem label="الاسم" value={form.name || "غير محدد"} />
                  <SummaryItem label="اسم المستخدم" value={form.username || "غير محدد"} />
                  <SummaryItem label="التواصل" value={form.email || form.phone || "غير محدد"} />
                  <SummaryItem label="الدور" value={form.role || "غير محدد"} />
                  <SummaryItem label="القسم" value={form.department || "غير محدد"} />
                  <SummaryItem label="الوظيفة" value={form.jobTitle || "غير محدد"} />
                  <SummaryItem label="حالة الحساب" value={form.accountStatus} />
                  <SummaryItem label="طريقة كلمة المرور" value={form.passwordMode === "temporary" ? "مؤقتة" : "رابط دعوة"} />
                  <SummaryItem label="عدد الصلاحيات" value={String(form.permissionKeys.length)} />
                  <SummaryItem label="الوحدات الظاهرة" value={summaryModules.join("، ") || "لا يوجد"} />
                </div>
              ) : null}
            </>
          ) : null}

          <div className="mt-8 flex flex-wrap justify-between gap-3">
            <button type="button" onClick={() => setStep((current) => Math.max(current - 1, 0))} disabled={step === 0} className={secondaryButtonClassName}>
              السابق
            </button>
            <div className="flex flex-wrap gap-3">
              {step < steps.length - 1 ? (
                <button type="button" onClick={nextStep} className={primaryButtonClassName}>
                  التالي
                </button>
              ) : (
                <button type="button" onClick={() => void handleCreate()} disabled={saving} className={primaryButtonClassName}>
                  {saving ? "جار الإنشاء..." : "إنشاء المستخدم"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-xs font-bold text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black text-white">{value}</p>
    </div>
  );
}

const fieldClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/50";

const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClassName =
  "inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black text-[var(--text-primary)] transition hover:border-[var(--accent)]/35 disabled:cursor-not-allowed disabled:opacity-60";
