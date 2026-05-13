"use client";

import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

const SETTINGS_CACHE_KEY = "settings_page_cache_v1";
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;
const PRINT_SETTINGS_CACHE_KEY = "print_settings_cache";

function persistSettingsCache(values: Record<string, string | number | boolean>) {
  try {
    sessionStorage.setItem(
      SETTINGS_CACHE_KEY,
      JSON.stringify({ values, cachedAt: Date.now() }),
    );
  } catch {
    // ignore cache write failure
  }
}

function readSettingsCache() {
  try {
    const cached = sessionStorage.getItem(SETTINGS_CACHE_KEY);
    if (!cached) {
      return null;
    }

    const parsed = JSON.parse(cached) as {
      values?: Record<string, string | number | boolean>;
      cachedAt?: number;
    };

    if (parsed.values && parsed.cachedAt && Date.now() - parsed.cachedAt < SETTINGS_CACHE_TTL_MS) {
      return parsed.values;
    }
  } catch {
    // ignore cache read failure
  }

  return null;
}

const SETTING_GROUPS = [
  { id: "general", label: "بيانات المؤسسة" },
  { id: "identity", label: "الهوية والشعار" },
  { id: "print", label: "الطباعة والفواتير" },
  { id: "reports", label: "التقارير" },
  { id: "finance", label: "المالية" },
  { id: "pharmacy", label: "الصيدلية" },
  { id: "private", label: "الحالات الخاصة" },
  { id: "security", label: "الأمان والجلسات" },
  { id: "notifications", label: "الإشعارات" },
  { id: "system", label: "النسخ الاحتياطي" },
];

type SettingSchema = {
  key: string;
  label: string;
  description: string;
  type: "string" | "number" | "boolean";
};

const DEFAULT_SETTINGS_MAP: Record<string, SettingSchema[]> = {
  general: [
    { key: "system_name", label: "اسم النظام", description: "الاسم الظاهر داخل النظام.", type: "string" },
    { key: "organization_name", label: "اسم المؤسسة", description: "الاسم الرسمي للمؤسسة.", type: "string" },
    { key: "contact_phone", label: "هاتف التواصل", description: "الرقم المعتمد في التواصل.", type: "string" },
    { key: "address", label: "العنوان الرئيسي", description: "العنوان الفعلي للمقر الرئيسي.", type: "string" },
  ],
  identity: [
    { key: "logo_url", label: "مسار الشعار (URL)", description: "رابط لصورة الشعار لعرضه في النظام.", type: "string" },
    { key: "theme", label: "الوضع", description: "ثيم النظام الحالي (فاتح/مظلم).", type: "string" },
    { key: "primary_color", label: "اللون الرئيسي", description: "لون الهوية الأساسية (Hex code).", type: "string" },
  ],
  print: [
    { key: "print_header_text", label: "ترويسة الطباعة", description: "النص الذي يظهر في أعلى التقارير.", type: "string" },
    { key: "stamp_url", label: "مسار الختم (URL)", description: "رابط لصورة الختم الرسمي للطباعة.", type: "string" },
    { key: "signature_url", label: "مسار التوقيع (URL)", description: "رابط لصورة التوقيع الافتراضي.", type: "string" },
    { key: "reference_format", label: "تنسيق الرقم المرجعي", description: "مثال: REP-YYYY-MM-DD", type: "string" },
  ],
  reports: [
    { key: "default_report_period", label: "الفترة الافتراضية", description: "الفترة الزمنية الافتراضية عند فتح التقارير.", type: "string" },
    { key: "hide_empty_sections", label: "إخفاء الأقسام الفارغة", description: "عدم طباعة الأقسام التي لا تحتوي على بيانات.", type: "boolean" },
  ],
  finance: [
    { key: "default_currency", label: "العملة الافتراضية", description: "عملة التقارير والسجلات المالية.", type: "string" },
    { key: "max_case_limit", label: "الحد الأعلى للحالة", description: "سقف افتراضي للملفات الطبية.", type: "number" },
    { key: "warning_percentage", label: "نسبة التنبيه", description: "متى يظهر تنبيه قبل نفاد الاعتماد.", type: "number" },
  ],
  pharmacy: [
    { key: "enable_expiry_alert", label: "تنبيه الصلاحية", description: "تفعيل تنبيهات قرب الانتهاء.", type: "boolean" },
    { key: "expiry_alert_days", label: "أيام التنبيه", description: "عدد الأيام قبل انتهاء الصلاحية.", type: "number" },
    { key: "enable_low_stock_alert", label: "تنبيه المخزون", description: "تنبيه عند انخفاض المخزون.", type: "boolean" },
  ],
  private: [
    { key: "enable_private_dispense", label: "تفعيل الحالات الخاصة", description: "إظهار قسم الحالات الخاصة للمالك.", type: "boolean" },
    { key: "hide_private_from_reports", label: "عزل عن التقارير", description: "إخفاء مالية الحالات الخاصة من التقارير العامة.", type: "boolean" },
  ],
  security: [
    { key: "maintenance_mode", label: "وضع الصيانة", description: "إيقاف الاستخدام العام للموظفين أثناء التحديثات.", type: "boolean" },
    { key: "enable_audit_log", label: "تفعيل سجل النشاط", description: "تسجيل جميع الحركات لغرض التدقيق.", type: "boolean" },
    { key: "session_timeout_minutes", label: "مهلة الجلسة (دقائق)", description: "إغلاق الجلسة تلقائياً بعد مدة من الخمول.", type: "number" },
  ],
  notifications: [
    { key: "enable_notifications", label: "تفعيل الإشعارات", description: "تشغيل التنبيهات العامة للنظام.", type: "boolean" },
    { key: "enable_email_notifications", label: "إشعارات البريد", description: "إرسال ملخصات وتقارير عبر البريد.", type: "boolean" },
  ],
  system: [
    { key: "enable_backup", label: "النسخ التلقائي", description: "إدارة النسخ الاحتياطي التلقائي.", type: "boolean" },
  ],
};

export default function SettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState("general");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [localValues, setLocalValues] = useState<Record<string, string | number | boolean>>({});
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);

  const canUpdateSettings = !!user && canUserPerform(user, "settings", "update");
  const canCreateSettings = !!user && canUserPerform(user, "settings", "create");

  const currentSettings = DEFAULT_SETTINGS_MAP[activeTab] || [];

  useEffect(() => {
    void fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const cachedValues = readSettingsCache();
    if (cachedValues) {
      setLocalValues(cachedValues);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/settings");
      const data = (await res.json()) as {
        data?: Array<{ key: string; value: string; type: "string" | "number" | "boolean" }>;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "تعذر تحميل الإعدادات.");
      }

      const settingsMap: Record<string, string | number | boolean> = {};
      (data.data ?? []).forEach((setting) => {
        if (setting.type === "boolean") {
          settingsMap[setting.key] = setting.value === "true";
        } else if (setting.type === "number") {
          settingsMap[setting.key] = Number(setting.value || 0);
        } else {
          settingsMap[setting.key] = setting.value;
        }
      });
      setLocalValues(settingsMap);
      persistSettingsCache(settingsMap);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "تعذر تحميل الإعدادات.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (key: string, type: SettingSchema["type"], group: string) => {
    if (!canUpdateSettings) {
      toast.error("ليس لديك صلاحية للتعديل");
      return;
    }

    setSavingKey(key);
    try {
      const value = localValues[key];
      const res = await fetch(`/api/settings/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value, type, group }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "فشل حفظ الإعداد.");
      }

      persistSettingsCache({ ...localValues, [key]: value });
      sessionStorage.removeItem(PRINT_SETTINGS_CACHE_KEY);
      toast.success("تم حفظ الإعداد", "تم تحديث القيمة بنجاح.");
    } catch (saveError) {
      toast.error(
        "فشل الحفظ",
        saveError instanceof Error ? saveError.message : "تعذر حفظ الإعداد.",
      );
    } finally {
      setSavingKey("");
    }
  };

  const handleCreateBackup = async () => {
    setBackupRunning(true);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "تعذر إنشاء النسخة الاحتياطية.");
      }

      toast.success("تم إنشاء النسخة الاحتياطية", "اكتملت العملية بنجاح.");
    } catch (backupError) {
      toast.error(
        "فشل النسخ الاحتياطي",
        backupError instanceof Error ? backupError.message : "تعذر إنشاء النسخة الاحتياطية.",
      );
    } finally {
      setBackupRunning(false);
      setConfirmBackup(false);
    }
  };

  const systemActions = useMemo(
    () => [
      {
        label: "إنشاء نسخة احتياطية",
        description: "ينشئ نسخة احتياطية فورية من النظام.",
        action: () => setConfirmBackup(true),
        visible: canCreateSettings,
      },
      {
        label: "استعادة نسخة",
        description: "هذه العملية تتطلب تدخل الدعم الفني لتفادي تعارض الجلسات الحية.",
        action: () =>
          toast.info(
            "استعادة النسخة تحتاج دعمًا فنيًا",
            "تواصل مع الدعم الفني لتنفيذ الاستعادة بأمان.",
          ),
        visible: canUpdateSettings,
      },
    ],
    [canCreateSettings, canUpdateSettings, toast],
  );

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">������� ������</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">����� ����� �������� ������ ����������.</p>
          </div>
        </section>

        <section className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
          {SETTING_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveTab(group.id)}
              className={`shrink-0 rounded-[1rem] px-4 py-1.5 text-[10px] font-black transition ${
                activeTab === group.id
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
              }`}
            >
              {group.label}
            </button>
          ))}
        </section>

        {loading ? <LoadingBlock label="جارٍ تحميل الإعدادات..." /> : null}

        {error ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        {!loading && !error ? (
          <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4">
              {currentSettings.length === 0 ? (
                <EmptyState
                  title="لا توجد إعدادات لهذا القسم"
                  description="لم تُعرّف إعدادات لهذا القسم بعد."
                />
              ) : (
                currentSettings.map((setting) => (
                  <div
                    key={setting.key}
                    className="glass-panel rounded-[1.75rem] p-5"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-xl font-black">{setting.label}</h2>
                        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                          {setting.description}
                        </p>
                        <code className="mt-2 block text-xs text-[var(--muted)]">{setting.key}</code>
                      </div>

                      <div className="w-full lg:w-72">
                        {setting.type === "boolean" ? (
                          <button
                            type="button"
                            disabled={!canUpdateSettings || savingKey === setting.key}
                            onClick={() => {
                              const nextValue = !localValues[setting.key];
                              setLocalValues((current) => ({ ...current, [setting.key]: nextValue }));
                              void handleSave(setting.key, setting.type, activeTab);
                            }}
                            className={`flex h-12 w-24 items-center rounded-full p-1 transition disabled:opacity-60 ${
                              localValues[setting.key] ? "bg-[var(--accent)]" : "bg-slate-700"
                            }`}
                          >
                            <span
                              className={`h-10 w-10 rounded-full bg-white transition ${
                                localValues[setting.key] ? "translate-x-12" : "translate-x-0"
                              }`}
                            />
                          </button>
                        ) : (
                          <input
                            type={setting.type === "number" ? "number" : "text"}
                            value={String(localValues[setting.key] ?? "")}
                            disabled={!canUpdateSettings}
                            onChange={(event) =>
                              setLocalValues((current) => ({
                                ...current,
                                [setting.key]:
                                  setting.type === "number"
                                    ? Number(event.target.value || 0)
                                    : event.target.value,
                              }))
                            }
                            onBlur={() => void handleSave(setting.key, setting.type, activeTab)}
                            className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 outline-none transition focus:border-[var(--accent)]/60 disabled:opacity-60"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-sm">
                <h2 className="text-xs font-black text-[var(--text-primary)]">���� ��������</h2>
                <div className="mt-3 grid gap-2">
                  <StatusRow label="����� ���������" value={canUpdateSettings ? "�����" : "��� �����"} />
                  <StatusRow label="������� ������" value={canCreateSettings ? "�����" : "��� �����"} />
                </div>
              </div>
              {activeTab === "system" ? (
                <div className="rounded-[1.25rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-4 shadow-sm">
                  <h2 className="text-xs font-black text-[var(--text-primary)]">����� ������</h2>
                  <div className="mt-3 space-y-2">
                    {systemActions.filter((item) => item.visible).map((item) => (
                      <button key={item.label} type="button" onClick={item.action} className="block w-full rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3 text-right transition hover:border-[var(--accent)]/40 active:scale-95">
                        <p className="text-[11px] font-black">{item.label}</p>
                        <p className="mt-0.5 text-[9px] text-[var(--text-muted)]">{item.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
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

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-2)] p-2">
      <p className="text-[9px] text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 text-xs font-black">{value}</p>
    </div>
  );
}

