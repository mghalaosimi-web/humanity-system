"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { useTheme } from "@/components/theme/theme-provider";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import PasskeyDevicesList from "@/components/PasskeyDevicesList";


type SettingType = "string" | "number" | "boolean";
type SettingRecord = {
  key: string;
  value: string;
  type: SettingType;
  group?: string;
};

const groupLabels: Record<string, string> = {
  general: "البيانات العامة",
  identity: "الهوية والشعار",
  print: "الطباعة",
  reports: "التقارير",
  finance: "المالية",
  pharmacy: "الصيدلية",
  private: "الحالات الخاصة",
  security: "الأمان والجلسات",
  notifications: "الإشعارات",
  system: "النظام والنسخ",
};

const settingMeta: Record<string, { label: string; description: string }> = {
  system_name: { label: "اسم النظام", description: "الاسم الظاهر في الواجهة وشاشات الاستخدام." },
  organization_name: { label: "اسم المؤسسة", description: "اسم الجهة المالكة للنظام." },
  contact_phone: { label: "هاتف التواصل", description: "رقم الاتصال الرسمي." },
  address: { label: "العنوان", description: "العنوان الإداري للمؤسسة." },
  logo_url: { label: "رابط الشعار", description: "صورة الشعار الرسمية للنظام." },
  theme: { label: "الثيم الافتراضي", description: "ثيم التشغيل الرئيسي للنظام." },
  primary_color: { label: "اللون الرئيسي", description: "لون الهوية الأساسي." },
  print_header_text: { label: "ترويسة الطباعة", description: "النص أعلى التقارير والمطبوعات." },
  stamp_url: { label: "رابط الختم", description: "صورة ختم المؤسسة." },
  signature_url: { label: "رابط التوقيع", description: "صورة التوقيع الافتراضي." },
  reference_format: { label: "تنسيق الرقم المرجعي", description: "صيغة الأرقام المرجعية والمستندات." },
  default_report_period: { label: "الفترة الافتراضية", description: "الفترة المستخدمة عند فتح التقارير." },
  hide_empty_sections: { label: "إخفاء الأقسام الفارغة", description: "إخفاء أجزاء التقرير التي لا تحتوي بيانات." },
  default_currency: { label: "العملة الافتراضية", description: "العملة المستخدمة في السجلات والتقارير." },
  max_case_limit: { label: "السقف الأعلى للحالة", description: "الحد الأعلى الافتراضي للملفات الطبية." },
  warning_percentage: { label: "نسبة التنبيه", description: "نسبة ظهور التنبيه قبل تجاوز السقف." },
  enable_expiry_alert: { label: "تنبيه الصلاحية", description: "تنبيهات قرب انتهاء الصلاحية للأدوية." },
  expiry_alert_days: { label: "أيام تنبيه الصلاحية", description: "عدد الأيام قبل الانتهاء." },
  enable_low_stock_alert: { label: "تنبيه المخزون", description: "التنبيه عند انخفاض المخزون." },
  maintenance_mode: { label: "وضع الصيانة", description: "تعليق الوصول العام أثناء التحديثات." },
  enable_audit_log: { label: "سجل التدقيق", description: "تسجيل عمليات المستخدمين لأغراض المتابعة." },
  session_timeout_minutes: { label: "مهلة الجلسة", description: "إنهاء الجلسة بعد فترة الخمول." },
  enable_notifications: { label: "الإشعارات", description: "تشغيل الإشعارات العامة." },
  enable_email_notifications: { label: "إشعارات البريد", description: "إرسال الإشعارات عبر البريد الإلكتروني." },
  enable_backup: { label: "النسخ الاحتياطي", description: "تشغيل النسخ الاحتياطي للنظام." },
};

export default function SettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const appearance = useTheme();
  const [activeGroup, setActiveGroup] = useState("general");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [settings, setSettings] = useState<SettingRecord[]>([]);
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);

  const canUpdateSettings = !!user && canUserPerform(user, "settings", "update");
  const canCreateSettings = !!user && canUserPerform(user, "settings", "create");

  const fetchSettings = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/settings", { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as { data?: SettingRecord[]; error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر تحميل الإعدادات.");
      }

      setSettings(Array.isArray(payload.data) ? payload.data : []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل الإعدادات.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchSettings();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  const groupedSettings = useMemo(() => {
    const result = new Map<string, SettingRecord[]>();
    settings.forEach((setting) => {
      const group = setting.group || inferGroup(setting.key);
      const groupItems = result.get(group) ?? [];
      groupItems.push(setting);
      result.set(group, groupItems);
    });
    return result;
  }, [settings]);

  const visibleGroups = useMemo(() => {
    const keys = Array.from(groupedSettings.keys());
    return keys.length ? keys : Object.keys(groupLabels);
  }, [groupedSettings]);

  const currentSettings = groupedSettings.get(activeGroup) ?? [];

  const updateSettingValue = (key: string, nextValue: string | boolean) => {
    setSettings((current) =>
      current.map((setting) => {
        if (setting.key !== key) return setting;
        return {
          ...setting,
          value: typeof nextValue === "boolean" ? String(nextValue) : nextValue,
        };
      }),
    );
  };

  const handleSave = async (setting: SettingRecord) => {
    if (!canUpdateSettings) {
      toast.error("ليست لديك صلاحية التعديل");
      return;
    }

    setSavingKey(setting.key);

    try {
      const response = await fetch(`/api/settings/${setting.key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: setting.value,
          type: setting.type,
          group: setting.group || inferGroup(setting.key),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر حفظ الإعداد.");
      }

      toast.success("تم حفظ الإعداد", "تم تحديث القيمة بنجاح.");
    } catch (saveError) {
      toast.error("فشل الحفظ", saveError instanceof Error ? saveError.message : "تعذر حفظ الإعداد.");
    } finally {
      setSavingKey("");
    }
  };

  const handleCreateBackup = async () => {
    setBackupRunning(true);
    try {
      const response = await fetch("/api/backup", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر إنشاء النسخة الاحتياطية.");
      }

      toast.success("تم إنشاء النسخة الاحتياطية", "اكتملت العملية بنجاح.");
    } catch (backupError) {
      toast.error("فشل النسخ الاحتياطي", backupError instanceof Error ? backupError.message : "تعذر إنشاء النسخة الاحتياطية.");
    } finally {
      setBackupRunning(false);
      setConfirmBackup(false);
    }
  };

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3">
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">Settings</p>
          <h1 className="mt-1 text-lg font-black">مركز الإعدادات والمظهر</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            إدارة مظهر النظام والإعدادات التشغيلية من نفس الواجهة مع تطبيق التغييرات بصريًا بشكل فوري.
          </p>
        </section>

        <section className="glass-panel flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#F6D58A]">Data Management</p>
            <h2 className="mt-1 text-base font-black text-white">استيراد البيانات القديمة</h2>
            <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
              استيراد آمن لملفات Excel القديمة مع ربط الأعمدة، معاينة الصفوف، واكتشاف التكرارات قبل حفظ أي سجل جديد.
            </p>
          </div>
          <Link
            href="/settings/import"
            className="inline-flex items-center justify-center rounded-[1rem] border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-3 text-sm font-black text-[var(--accent)]"
          >
            فتح شاشة الاستيراد
          </Link>
        </section>

        <section className="glass-panel relative overflow-hidden border border-cyan-500/20 bg-gradient-to-br from-[#020617] to-[#04101b] p-6">
          <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-cyan-500/10 blur-[50px]"></div>
          <div className="absolute -left-20 -bottom-20 h-40 w-40 rounded-full bg-emerald-500/10 blur-[50px]"></div>
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.24em] text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span>
                Apex Cloud Sync
              </div>
              <h2 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">النسخ الاحتياطي السحابي (Google Drive)</h2>
              <p className="text-xs leading-6 text-slate-300 max-w-lg">
                يتم تشفير قاعدة البيانات بالكامل ومزامنتها لحظياً مع خوادم Google Drive. يتم تسجيل هذه العملية حصرياً في سجلات التدقيق الصارمة ولا تتاح إلا لمالك النظام أو مديره.
              </p>
            </div>
            <div className="flex flex-col items-center gap-4 md:items-end">
              <button
                type="button"
                onClick={() => setConfirmBackup(true)}
                disabled={backupRunning || !canCreateSettings}
                className="group relative inline-flex items-center justify-center rounded-[1rem] bg-gradient-to-r from-cyan-600 to-emerald-600 px-8 py-4 text-sm font-black text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all hover:scale-105 hover:shadow-[0_0_25px_rgba(16,185,129,0.5)] disabled:opacity-50 disabled:hover:scale-100"
              >
                <div className="absolute inset-0 -z-10 rounded-[1rem] bg-gradient-to-r from-cyan-400 to-emerald-400 opacity-0 blur-xl transition-opacity group-hover:opacity-40"></div>
                {backupRunning ? "جاري المزامنة المشفرة..." : "النسخ الاحتياطي الآن"}
              </button>
              <Link
                href="/settings/backup"
                className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 transition-colors underline decoration-cyan-500/30 underline-offset-4"
              >
                إدارة النسخ الاحتياطية السابقة
              </Link>
            </div>
          </div>
        </section>

        <section className="glass-panel flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#4FD8FF]">Security</p>
            <h2 className="mt-1 text-base font-black text-white">الأجهزة والجلسات النشطة</h2>
            <p className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
              راجع جميع الجلسات النشطة على حسابك وأنهِ أي جلسة غير مألوفة لحماية حسابك من الوصول غير المصرح به.
            </p>
          </div>
          <Link
            href="/settings/devices"
            className="inline-flex items-center justify-center rounded-[1rem] border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-black text-white hover:bg-white/[0.08] transition"
          >
            إدارة الأجهزة
          </Link>
          <Link
            href="/settings/sessions"
            className="inline-flex items-center justify-center rounded-[1rem] border border-[#4FD8FF]/30 bg-[#4FD8FF]/10 px-4 py-3 text-sm font-black text-[#4FD8FF] hover:bg-[#4FD8FF]/20 transition"
          >
            إدارة الجلسات
          </Link>
        </section>

        <section className="grid gap-3 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="glass-panel space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#F6D58A]">Appearance</p>
                <h2 className="text-base font-black">إعدادات الشكل</h2>
              </div>
              <button type="button" onClick={appearance.resetAppearance} className="text-xs font-black text-[var(--accent)]">
                إعادة الضبط
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Premium Mode", active: appearance.theme === "premium", onClick: () => appearance.setThemeName("premium") },
                { label: "Medical Mode", active: appearance.theme === "medical", onClick: () => appearance.setThemeName("medical") },
                { label: "Midnight Mode", active: appearance.theme === "midnight", onClick: () => appearance.setThemeName("midnight") },
                { label: "Royal Gold", active: appearance.theme === "royal-gold", onClick: () => appearance.setThemeName("royal-gold") },
              ].map((item) => (
                <button key={item.label} type="button" onClick={item.onClick} className={`rounded-[1rem] border px-3 py-3 text-sm font-black ${item.active ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-white/10 bg-white/[0.03]"}`}>
                  {item.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <SelectCard
                title="الكثافة"
                value={appearance.density}
                options={[
                  { value: "comfortable", label: "مريح" },
                  { value: "compact", label: "مضغوط" },
                  { value: "ultra-compact", label: "شديد" },
                ]}
                onSelect={(value) => appearance.setDensity(value as typeof appearance.density)}
              />
              <SelectCard
                title="الاستدارة"
                value={appearance.cardRadius}
                options={[
                  { value: "soft", label: "ناعم" },
                  { value: "rounded", label: "متوازن" },
                  { value: "pill", label: "فاخر" },
                ]}
                onSelect={(value) => appearance.setCardRadius(value as typeof appearance.cardRadius)}
              />
              <SelectCard
                title="الوهج"
                value={appearance.glowIntensity}
                options={[
                  { value: "low", label: "هادئ" },
                  { value: "medium", label: "متوسط" },
                  { value: "high", label: "قوي" },
                ]}
                onSelect={(value) => appearance.setGlowIntensity(value as typeof appearance.glowIntensity)}
              />
              <SelectCard
                title="الخط"
                value={appearance.fontScale}
                options={[
                  { value: "sm", label: "صغير" },
                  { value: "md", label: "قياسي" },
                  { value: "lg", label: "كبير" },
                ]}
                onSelect={(value) => appearance.setFontScale(value as typeof appearance.fontScale)}
              />
            </div>
          </div>

          <div className="glass-panel space-y-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">System</p>
              <h2 className="text-base font-black">حالة النظام</h2>
            </div>

            <StatusRow label="صلاحية التعديل" value={canUpdateSettings ? "متاحة" : "غير متاحة"} />
            <StatusRow label="صلاحية النسخ" value={canCreateSettings ? "متاحة" : "غير متاحة"} />
            <StatusRow label="نمط الهيدر" value={appearance.headerStyle === "glass" ? "زجاجي" : "صلب"} />
            <StatusRow label="أسلوب اللوحات" value={appearance.sidebarStyle === "floating" ? "عائم" : "لوحي"} />

            <Link
              href="/settings/backup"
              className="inline-flex w-full items-center justify-center rounded-[1rem] border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-4 py-3 text-sm font-black text-[var(--text-primary)] hover:bg-[var(--accent)]/20 transition text-center"
            >
              إدارة النسخ الاحتياطي والسجلات
            </Link>
          </div>
        </section>

        <section className="flex gap-2 overflow-x-auto pb-1 compact-chip-row">
          {visibleGroups.map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setActiveGroup(group)}
              className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-black ${activeGroup === group ? "bg-[var(--accent)] text-[#04101B]" : "border border-white/10 bg-white/[0.03] text-[var(--text-soft)]"}`}
            >
              {groupLabels[group] ?? group}
            </button>
          ))}
        </section>

        {loading ? <LoadingBlock label="جاري تحميل الإعدادات..." /> : null}
        {error ? <div className="rounded-[1rem] border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">{error}</div> : null}

        {!loading && !error ? (
          <>
            <section className="glass-panel space-y-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">{groupLabels[activeGroup] ?? activeGroup}</p>
              <h2 className="text-base font-black">الإعدادات التفصيلية</h2>
            </div>

            {currentSettings.length ? (
              <div className="space-y-3">
                {currentSettings.map((setting) => {
                  const meta = settingMeta[setting.key] ?? {
                    label: setting.key.replaceAll("_", " "),
                    description: "إعداد عام مرتبط بهذه الوحدة.",
                  };

                  const checked = setting.value === "true";

                  return (
                    <div key={setting.key} className="rounded-[1.1rem] border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0 flex-1 text-right">
                          <h3 className="text-sm font-black">{meta.label}</h3>
                          <p className="mt-1 text-[12px] leading-6 text-[var(--text-muted)]">{meta.description}</p>
                          <code className="mt-1 block text-[10px] text-[var(--text-muted)]">{setting.key}</code>
                        </div>

                        <div className="w-full lg:w-72">
                          {setting.type === "boolean" ? (
                            <button
                              type="button"
                              disabled={!canUpdateSettings || savingKey === setting.key}
                              onClick={() => {
                                const nextValue = !checked;
                                updateSettingValue(setting.key, nextValue);
                                void handleSave({ ...setting, value: String(nextValue) });
                              }}
                              className={`flex h-12 w-24 items-center rounded-full p-1 transition disabled:opacity-60 ${checked ? "bg-[var(--accent)]" : "bg-slate-700"}`}
                            >
                              <span className={`h-10 w-10 rounded-full bg-white transition ${checked ? "translate-x-12" : "translate-x-0"}`} />
                            </button>
                          ) : (
                            <input
                              type={setting.type === "number" ? "number" : "text"}
                              value={setting.value}
                              disabled={!canUpdateSettings}
                              onChange={(event) => updateSettingValue(setting.key, event.target.value)}
                              onBlur={() => {
                                const currentSetting = settings.find((item) => item.key === setting.key);
                                if (currentSetting) {
                                  void handleSave(currentSetting);
                                }
                              }}
                              className="field-control disabled:opacity-60"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState title="لا توجد إعدادات في هذا القسم" description="قد لا يكون لهذا القسم إعدادات مخزنة بعد." />
            )}
          </section>

          <section className="glass-panel space-y-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[var(--accent)]">الأمان</p>
              <h2 className="text-base font-black">البصمة ومفاتيح المرور</h2>
            </div>

            <div className="grid gap-3">
              <div>
                <div id="passkey-section">
                  <PasskeyDevicesList />
                </div>
              </div>
            </div>

            <p className="mt-2 text-xs text-[var(--text-muted)]">لا يتم حفظ البصمة نفسها، يتم حفظ مفتاح عام آمن فقط.</p>
          </section>
          </>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmBackup}
        title="إنشاء نسخة احتياطية"
        description="سيتم تنفيذ نسخة احتياطية للنظام الآن. هل تريد المتابعة؟"
        confirmLabel="بدء النسخ"
        loading={backupRunning}
        tone="primary"
        onCancel={() => setConfirmBackup(false)}
        onConfirm={() => void handleCreateBackup()}
      />
    </ProtectedPage>
  );
}

function inferGroup(key: string) {
  if (key.includes("report")) return "reports";
  if (key.includes("finance") || key.includes("currency") || key.includes("case_limit")) return "finance";
  if (key.includes("pharmacy") || key.includes("stock") || key.includes("expiry")) return "pharmacy";
  if (key.includes("notify")) return "notifications";
  if (key.includes("session") || key.includes("audit") || key.includes("maintenance")) return "security";
  if (key.includes("print") || key.includes("stamp") || key.includes("signature")) return "print";
  if (key.includes("logo") || key.includes("theme") || key.includes("color")) return "identity";
  if (key.includes("backup")) return "system";
  return "general";
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-3">
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function SelectCard({
  title,
  value,
  options,
  onSelect,
}: {
  title: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="rounded-[1rem] border border-white/10 bg-white/[0.03] p-3">
      <p className="mb-2 text-[11px] font-black text-[var(--text-muted)]">{title}</p>
      <div className="grid gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onSelect(option.value)}
            className={`rounded-[0.9rem] px-3 py-2 text-xs font-bold ${value === option.value ? "bg-[var(--accent)]/12 text-[var(--text-primary)]" : "border border-white/10 bg-white/[0.02] text-[var(--text-soft)]"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
