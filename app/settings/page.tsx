"use client";

import { useMemo, useState } from "react";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { accentOptions, useTheme } from "@/components/theme/theme-provider";
import { useAuditLog } from "@/hooks/use-audit-log";
import { defaultSystemSettings, useSystemSettings } from "@/hooks/use-system-settings";
import { disableEmergencyMode, enableEmergencyMode } from "@/lib/api-client";
import { addAuditEntry } from "@/lib/audit";
import {
  SECTION_LABELS,
  canManageSystem,
  getEffectivePermissions,
  isOwner,
} from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import { APP_SECTIONS, USER_ROLES } from "@/types/auth";

const editableSections = APP_SECTIONS.filter((section) => section !== "dashboard");

export default function SettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const { mode, accent, setMode, setAccent } = useTheme();
  const { settings, isReady, saveSettings, refresh } = useSystemSettings();
  const { entries, isReady: auditReady, refresh: refreshAudit } = useAuditLog();
  const [emergencyCode, setEmergencyCode] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingEmergency, setIsUpdatingEmergency] = useState(false);

  const canEditSettings = !!user && canManageSystem(user.role);
  const ownerReadOnly = !!user && isOwner(user.role);

  const recentAuditEntries = useMemo(() => entries.slice(0, 12), [entries]);

  const updateSetting = <K extends keyof typeof settings>(field: K, value: (typeof settings)[K]) => {
    if (!canEditSettings) return;
    void saveSettings({
      ...settings,
      [field]: value,
    });
  };

  const toggleModule = (key: string) => {
    if (!canEditSettings) return;
    void saveSettings({
      ...settings,
      enabledModules: {
        ...settings.enabledModules,
        [key]: !settings.enabledModules[key],
      },
    });
  };

  const handleReset = async () => {
    if (!canEditSettings) return;
    setIsSaving(true);
    try {
      await saveSettings(defaultSystemSettings);
      toast.success("تمت استعادة الإعدادات", "أعيدت القيم الافتراضية للوحة النظام.");
    } catch (error) {
      toast.error("تعذر استعادة الإعدادات", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmergencyEnable = async () => {
    if (!user || !isOwner(user.role)) return;
    if (!emergencyCode.trim()) {
      toast.error("كود الطوارئ مطلوب", "أدخل كود الطوارئ لتفعيل الصلاحيات المؤقتة.");
      return;
    }

    setIsUpdatingEmergency(true);
    try {
      await enableEmergencyMode(emergencyCode.trim());
      await refresh();
      await refreshAudit();
      addAuditEntry({
        action: "دخول طوارئ",
        module: "الإعدادات",
        actor: user,
        details: "تم طلب وضع الطوارئ من لوحة الإعدادات.",
        isEmergency: true,
      });
      toast.success("تم تفعيل وضع الطوارئ", "أصبح للمالك صلاحيات مؤقتة لمدة ساعة واحدة.");
      setEmergencyCode("");
    } catch (error) {
      toast.error("تعذر تفعيل الطوارئ", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setIsUpdatingEmergency(false);
    }
  };

  const handleEmergencyDisable = async () => {
    if (!user || (!isOwner(user.role) && !canEditSettings)) return;
    setIsUpdatingEmergency(true);
    try {
      await disableEmergencyMode();
      await refresh();
      await refreshAudit();
      toast.success("تم إيقاف وضع الطوارئ", "عادت الصلاحيات إلى وضعها الطبيعي.");
    } catch (error) {
      toast.error("تعذر إيقاف الطوارئ", error instanceof Error ? error.message : "حدث خطأ غير متوقع.");
    } finally {
      setIsUpdatingEmergency(false);
    }
  };

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-8">
        <section className="hero-panel rounded-[2rem] p-6">
          <p className="text-sm font-bold text-[var(--accent)]">لوحة الإدارة العامة</p>
          <h1 className="mt-2 text-3xl font-black md:text-5xl">الإعدادات المرنة والصلاحيات المركزية</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--text-muted)]">
            هذه الصفحة تجمع إعدادات النظام الأساسية، مرونة الوحدات، الخصم الافتراضي، هوية المؤسسة،
            وسجل التدقيق. مدير النظام فقط يستطيع الحفظ والتعديل، بينما يملك مالك النظام وضعًا رقابيًا
            مع إمكانية تفعيل الطوارئ بكود سري عند الحاجة.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Badge tone={canEditSettings ? "success" : ownerReadOnly ? "warning" : "neutral"}>
              {canEditSettings ? "صلاحية كاملة للمدير" : ownerReadOnly ? "وضع رقابي للمالك" : "وصول حسب الدور"}
            </Badge>
            <Badge tone={settings.emergencyModeEnabled ? "danger" : "neutral"}>
              {settings.emergencyModeEnabled ? "وضع الطوارئ مفعل" : "وضع الطوارئ غير مفعل"}
            </Badge>
          </div>
        </section>

        {!isReady ? <LoadingBlock label="جار تحميل إعدادات النظام..." /> : null}

        {(ownerReadOnly || !canEditSettings) && (
          <section className="glass-panel rounded-[2rem] border border-amber-500/20 bg-amber-500/10 p-5">
            <p className="text-sm font-black text-amber-300">تنبيه صلاحيات</p>
            <p className="mt-2 leading-7 text-amber-100/90">
              {ownerReadOnly
                ? "حساب مالك النظام في الوضع الطبيعي مخصص للمراقبة فقط. لا تظهر أزرار التعديل أو الاعتماد أو حذف البيانات إلا عند تفعيل وضع الطوارئ."
                : "هذه الصفحة للعرض فقط وفق الصلاحيات الحالية، ولا يمكن تنفيذ تعديلات إدارية منها."}
            </p>
          </section>
        )}

        <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="هوية النظام"
              title="البيانات الأساسية"
              description="قيم تشغيلية يجب أن تكون مرنة وقابلة للتعديل من مدير النظام فقط."
            />
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label="اسم النظام">
                <input
                  value={settings.systemName ?? defaultSystemSettings.systemName}
                  onChange={(event) => updateSetting("systemName", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="اسم المدير">
                <input
                  value={settings.managerName ?? defaultSystemSettings.managerName}
                  onChange={(event) => updateSetting("managerName", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="اسم الجهة">
                <input
                  value={settings.organizationName}
                  onChange={(event) => updateSetting("organizationName", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="المستشفى الرئيسي">
                <input
                  value={settings.mainHospital ?? settings.defaultHospital}
                  onChange={(event) => updateSetting("mainHospital", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="المحافظة الافتراضية">
                <input
                  value={settings.defaultGovernorate}
                  onChange={(event) => updateSetting("defaultGovernorate", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="نسبة الخصم الافتراضية %">
                <input
                  type="number"
                  value={String(settings.defaultDiscountPercent ?? 30)}
                  onChange={(event) =>
                    updateSetting("defaultDiscountPercent", Number(event.target.value || 0))
                  }
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
            </div>
          </section>

          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="المظهر"
              title="الثيم والتخصيص"
              description="إعدادات بصرية موحدة لكل الصفحات مع دعم Light وDark."
            />
            <div className="mt-6 space-y-5">
              <div>
                <label className="mb-3 block text-sm font-bold">وضع العرض</label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["dark", "light"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setMode(item)}
                      className={`rounded-2xl border px-5 py-4 text-right font-black transition ${
                        mode === item
                          ? "border-[var(--accent)] bg-[var(--accent)]/15"
                          : "border-[var(--border-color)] bg-[var(--surface-2)]"
                      }`}
                    >
                      {item === "dark" ? "الوضع الداكن" : "الوضع الفاتح"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-3 block text-sm font-bold">اللون الرئيسي</label>
                <div className="grid gap-3 sm:grid-cols-4">
                  {accentOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setAccent(option.value)}
                      className={`rounded-2xl border p-4 text-center font-black transition ${
                        accent === option.value
                          ? "border-[var(--accent)] bg-[var(--accent)]/15"
                          : "border-[var(--border-color)] bg-[var(--surface-2)]"
                      }`}
                    >
                      <span className={`mx-auto mb-3 block h-8 w-8 rounded-full ${option.className}`} />
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="الوحدات"
              title="تفعيل وتعطيل الوحدات"
              description="أي وحدة يمكن تعطيلها أو تفعيلها من لوحة المدير دون تعديل الكود."
            />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {editableSections.map((section) => {
                const enabled = settings.enabledModules[section] ?? true;
                return (
                  <button
                    key={section}
                    type="button"
                    onClick={() => toggleModule(section)}
                    disabled={!canEditSettings}
                    className={`rounded-2xl border p-4 text-right transition ${
                      enabled
                        ? "border-[var(--accent)] bg-[var(--accent)]/12"
                        : "border-[var(--border-color)] bg-[var(--surface-2)]"
                    } disabled:cursor-not-allowed disabled:opacity-65`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-black">{SECTION_LABELS[section]}</h3>
                        <p className="mt-1 text-sm text-[var(--text-muted)]">
                          {enabled ? "الوحدة مفعلة حاليًا" : "الوحدة معطلة حاليًا"}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-black ${
                          enabled
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-500/10 text-[var(--text-muted)]"
                        }`}
                      >
                        {enabled ? "مفعلة" : "معطلة"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="سياسات التشغيل"
              title="إعدادات متقدمة"
              description="حد الرفع، أنواع الملفات، وضع اللوحة، والإشعارات الذكية."
            />
            <div className="mt-6 grid gap-4">
              <Field label="الحد الأقصى للرفع بالميجابايت">
                <input
                  value={settings.maxUploadSizeMb}
                  onChange={(event) => updateSetting("maxUploadSizeMb", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="أنواع الملفات المسموحة">
                <input
                  value={settings.allowedUploadTypes}
                  onChange={(event) => updateSetting("allowedUploadTypes", event.target.value)}
                  disabled={!canEditSettings}
                  className={fieldClass}
                />
              </Field>
              <Field label="وضع لوحة التحكم">
                <select
                  value={settings.dashboardMode}
                  onChange={(event) =>
                    updateSetting("dashboardMode", event.target.value as "smart" | "classic")
                  }
                  disabled={!canEditSettings}
                  className={fieldClass}
                >
                  <option value="smart">ذكي</option>
                  <option value="classic">كلاسيكي</option>
                </select>
              </Field>
              <button
                type="button"
                onClick={() => updateSetting("autoNotifications", !settings.autoNotifications)}
                disabled={!canEditSettings}
                className={`rounded-2xl border px-4 py-3 text-right font-black transition ${
                  settings.autoNotifications
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                } disabled:cursor-not-allowed disabled:opacity-65`}
              >
                {settings.autoNotifications ? "الإشعارات التلقائية مفعلة" : "الإشعارات التلقائية معطلة"}
              </button>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  disabled={!canEditSettings || isSaving}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 font-black transition hover:border-[var(--accent)]/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  استعادة الإعدادات الافتراضية
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="الصلاحيات"
              title="الأدوار والمصفوفة الافتراضية"
              description="مدير النظام فقط يستطيع تعديل صلاحيات الموظفين. المالك يملك مشاهدة كاملة فقط."
            />
            <div className="mt-6 overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
              <table className="w-full min-w-[1180px] text-right">
                <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-4">الدور</th>
                    <th className="px-4 py-4">الوحدة</th>
                    <th className="px-4 py-4">عرض</th>
                    <th className="px-4 py-4">إضافة</th>
                    <th className="px-4 py-4">تعديل</th>
                    <th className="px-4 py-4">حذف</th>
                    <th className="px-4 py-4">اعتماد</th>
                    <th className="px-4 py-4">تصدير</th>
                  </tr>
                </thead>
                <tbody>
                  {USER_ROLES.flatMap((role) =>
                    editableSections.map((section, index) => {
                      const permissions = getEffectivePermissions(role)[section];
                      return (
                        <tr key={`${role}-${section}`} className="border-t border-[var(--border-color)]">
                          {index === 0 ? (
                            <td className="px-4 py-4 font-black" rowSpan={editableSections.length}>
                              {role}
                            </td>
                          ) : null}
                          <td className="px-4 py-4 text-sm">{SECTION_LABELS[section]}</td>
                          <PermissionCell active={permissions.read} />
                          <PermissionCell active={permissions.create} />
                          <PermissionCell active={permissions.update} />
                          <PermissionCell active={permissions.delete} />
                          <PermissionCell active={permissions.approve} />
                          <PermissionCell active={permissions.export} />
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-panel rounded-[2rem] p-6">
            <SectionTitle
              eyebrow="الطوارئ"
              title="وضع الطوارئ للمالك"
              description="كود سري يمنح المالك صلاحيات مدير النظام مؤقتًا، وكل العمليات تسجل تلقائيًا."
            />
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
                <p className="text-sm font-black">الحالة الحالية</p>
                <p className="mt-2 text-lg font-black">
                  {settings.emergencyModeEnabled ? "مفعل" : "غير مفعل"}
                </p>
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  {settings.emergencyModeExpiresAt
                    ? `ينتهي في ${new Date(settings.emergencyModeExpiresAt).toLocaleString("ar-YE")}`
                    : "لا يوجد تفعيل طوارئ نشط حاليًا."}
                </p>
              </div>

              {ownerReadOnly ? (
                <>
                  <Field label="كود الطوارئ">
                    <input
                      type="password"
                      value={emergencyCode}
                      onChange={(event) => setEmergencyCode(event.target.value)}
                      className={fieldClass}
                      placeholder="أدخل كود الطوارئ السري"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => void handleEmergencyEnable()}
                      disabled={isUpdatingEmergency}
                      className="rounded-2xl bg-amber-500/15 px-5 py-3 font-black text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-60"
                    >
                      تفعيل وضع الطوارئ
                    </button>
                    {settings.emergencyModeEnabled ? (
                      <button
                        type="button"
                        onClick={() => void handleEmergencyDisable()}
                        disabled={isUpdatingEmergency}
                        className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-3 font-black text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-60"
                      >
                        إيقاف الطوارئ
                      </button>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-4 text-sm text-[var(--text-muted)]">
                  {canEditSettings
                    ? "مدير النظام يستطيع إيقاف وضع الطوارئ إن كان مفعلًا، لكنه لا يفعله."
                    : "هذه الأداة متاحة لمالك النظام فقط، وتستخدم في الحالات الاستثنائية."}
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="glass-panel rounded-[2rem] p-6">
          <SectionTitle
            eyebrow="سجل التدقيق"
            title="آخر العمليات الموثقة"
            description="كل إضافة أو تعديل أو حذف أو اعتماد أو دخول أو طوارئ يسجل هنا من قاعدة البيانات."
          />
          {!auditReady ? (
            <div className="mt-6">
              <LoadingBlock label="جار تحميل سجل التدقيق..." />
            </div>
          ) : recentAuditEntries.length ? (
            <div className="table-shell mt-6">
              <table className="w-full min-w-[980px] text-right">
                <thead>
                  <tr>
                    {["العملية", "الوحدة", "السجل", "المنفذ", "التفاصيل", "التاريخ"].map((head) => (
                      <th
                        key={head}
                        className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]"
                      >
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentAuditEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="border-b border-[var(--border-color)] px-4 py-4">
                        <Badge tone={entry.isEmergency ? "danger" : "neutral"}>{entry.action}</Badge>
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm font-bold">
                        {entry.module}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.entityName ?? entry.entityId ?? "غير محدد"}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.actorName}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {entry.details}
                      </td>
                      <td className="border-b border-[var(--border-color)] px-4 py-4 text-sm text-[var(--text-muted)]">
                        {new Date(entry.createdAt).toLocaleString("ar-YE")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="لا توجد عمليات موثقة بعد"
                description="سيظهر هنا سجل النظام الفعلي بمجرد تنفيذ عمليات تشغيلية أو إدارية."
              />
            </div>
          )}
        </section>
      </div>
    </ProtectedPage>
  );
}

function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <p className="text-sm font-bold text-[var(--accent)]">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-black">{title}</h2>
      <p className="mt-2 leading-7 text-[var(--text-muted)]">{description}</p>
    </div>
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
    <div>
      <label className="mb-2 block text-sm font-bold">{label}</label>
      {children}
    </div>
  );
}

function PermissionCell({ active }: { active: boolean }) {
  return (
    <td className="px-4 py-4">
      <span
        className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${
          active
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            : "border-slate-500/20 bg-slate-500/10 text-[var(--text-muted)]"
        }`}
      >
        {active ? "نعم" : "لا"}
      </span>
    </td>
  );
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : tone === "warning"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : tone === "danger"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
          : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-primary)]";

  return <span className={`rounded-full border px-3 py-1 text-xs font-black ${toneClass}`}>{children}</span>;
}

const fieldClass =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 disabled:cursor-not-allowed disabled:opacity-65";
