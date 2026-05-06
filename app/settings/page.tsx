"use client";

import { useState, useEffect } from "react";
import ProtectedPage from "@/components/layout/protected-page";
import { useCurrentUser } from "@/providers/current-user-provider";

const SETTING_GROUPS = [
  { id: "general", label: "عام" },
  { id: "finance", label: "المالية" },
  { id: "pharmacy", label: "الصيدلية" },
  { id: "services", label: "الخدمات" },
  { id: "notifications", label: "الإشعارات" },
  { id: "ui", label: "الواجهة" },
  { id: "system", label: "النظام" }
];

const DEFAULT_SETTINGS_MAP: Record<string, any[]> = {
  general: [
    { key: "system_name", label: "اسم النظام", description: "الاسم الذي يظهر في النظام", type: "string" },
    { key: "system_logo", label: "شعار النظام", description: "رابط لصورة الشعار", type: "string" },
    { key: "system_description", label: "وصف النظام", description: "وصف عام يظهر في التقارير", type: "string" },
    { key: "organization_name", label: "اسم المؤسسة", description: "الاسم الرسمي للمؤسسة", type: "string" },
    { key: "contact_phone", label: "هاتف التواصل", description: "يظهر في الفواتير والتقارير", type: "string" },
    { key: "contact_email", label: "البريد الإلكتروني", description: "للتواصل مع الدعم", type: "string" },
    { key: "default_language", label: "اللغة الافتراضية", description: "مثلاً ar", type: "string" },
    { key: "timezone", label: "المنطقة الزمنية", description: "مثلاً Asia/Aden", type: "string" },
  ],
  finance: [
    { key: "default_currency", label: "العملة الافتراضية", description: "مثلاً ريال يمني", type: "string" },
    { key: "max_case_limit", label: "الحد الأقصى للحالة", description: "الرصيد الافتراضي للحالات", type: "number" },
    { key: "warning_percentage", label: "نسبة التنبيه", description: "متى يرسل النظام تنبيهاً قبل نفاد الرصيد (مثلاً 80)", type: "number" },
    { key: "allow_over_spending", label: "السماح بتجاوز السقف", description: "هل يمكن صرف مبالغ أكثر من المعتمد؟", type: "boolean" },
    { key: "approval_required", label: "طلب اعتماد للمصاريف", description: "هل تتطلب المصاريف الكبيرة موافقة مسبقة؟", type: "boolean" },
    { key: "auto_close_case", label: "إغلاق الحالة تلقائياً", description: "إغلاق الحالة عند استنفاد الرصيد المالي", type: "boolean" },
  ],
  pharmacy: [
    { key: "allow_negative_stock", label: "السماح بالسحب بالسالب", description: "صرف علاج حتى لو لم يتوفر في المخزون", type: "boolean" },
    { key: "enable_expiry_alert", label: "تنبيه الصلاحية", description: "تفعيل تنبيهات انتهاء الصلاحية", type: "boolean" },
    { key: "expiry_alert_days", label: "أيام تنبيه الصلاحية", description: "قبل كم يوم يتم التنبيه (مثلاً 90)", type: "number" },
    { key: "enable_low_stock_alert", label: "تنبيه نقص المخزون", description: "تفعيل الإشعارات عند وصول الدواء للحد الأدنى", type: "boolean" },
    { key: "low_stock_threshold", label: "الحد الأدنى للتنبيه", description: "الكمية التي عندها يعتبر المخزون منخفضاً", type: "number" },
    { key: "default_medication_price", label: "السعر الافتراضي للأدوية", description: "السعر في حال لم يتم تحديد سعر للصنف", type: "number" },
  ],
  services: [
    { key: "enable_custom_services", label: "خدمات مخصصة", description: "السماح للمستخدم بإضافة خدمات غير مسجلة في النظام", type: "boolean" },
    { key: "require_service_price", label: "إجبار السعر", description: "عدم السماح بتقديم خدمة بدون سعر", type: "boolean" },
    { key: "default_service_category", label: "التصنيف الافتراضي", description: "عند إنشاء خدمة جديدة", type: "string" },
    { key: "allow_external_services", label: "خدمات خارجية", description: "السماح بتسجيل خدمات تتم خارج المستشفى", type: "boolean" },
  ],
  notifications: [
    { key: "enable_notifications", label: "تفعيل الإشعارات", description: "تشغيل أو إيقاف نظام التنبيهات بالكامل", type: "boolean" },
    { key: "enable_sound", label: "تفعيل الصوت", description: "تشغيل صوت عند وصول تنبيه جديد", type: "boolean" },
    { key: "enable_email_notifications", label: "إشعارات البريد", description: "إرسال ملخص عبر البريد الإلكتروني للمدير", type: "boolean" },
    { key: "enable_urgent_notifications", label: "تنبيهات الطوارئ", description: "إظهار التنبيهات الحرجة في واجهة منبثقة", type: "boolean" },
    { key: "notification_retention_days", label: "أيام حفظ الإشعارات", description: "متى يتم مسح الإشعارات القديمة (مثلاً 30)", type: "number" },
  ],
  ui: [
    { key: "theme", label: "الوضع", description: "فاتح أم داكن (dark / light)", type: "string" },
    { key: "primary_color", label: "اللون الرئيسي", description: "كود اللون الأساسي", type: "string" },
    { key: "enable_sidebar", label: "تفعيل القائمة الجانبية", description: "بدل القائمة العلوية", type: "boolean" },
    { key: "enable_quick_actions", label: "الإجراءات السريعة", description: "إظهار قائمة الإجراءات السريعة", type: "boolean" },
    { key: "default_dashboard_view", label: "شكل الرئيسية", description: "كلاسيكي أم ذكي", type: "string" },
  ],
  system: [
    { key: "maintenance_mode", label: "وضع الصيانة", description: "إغلاق النظام للصيانة (للملاك فقط)", type: "boolean" },
    { key: "debug_mode", label: "وضع التطوير (Debug)", description: "طباعة الأخطاء بالتفصيل", type: "boolean" },
    { key: "log_level", label: "مستوى السجلات", description: "info, warning, error", type: "string" },
    { key: "enable_audit_log", label: "تفعيل سجل النشاط", description: "تسجيل كل حركات المستخدمين", type: "boolean" },
    { key: "enable_timeline", label: "سجل الحالات الزمني", description: "تفعيل السجل الزمني بداخل ملفات المرضى", type: "boolean" },
    { key: "enable_backup", label: "النسخ الاحتياطي التلقائي", description: "أخذ نسخة احتياطية بشكل يومي", type: "boolean" },
  ]
};

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [localValues, setLocalValues] = useState<Record<string, any>>({});

  // Roles: Owner (view only), Manager (edit all), Admin (limited edit)
  const isOwner = user?.role === "مالك النظام";
  const isManager = user?.role === "مدير النظام";
  const isAdmin = user?.role === "نائب المدير";

  const canEdit = isManager || isAdmin;

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        const settingsMap: Record<string, any> = {};
        data.data.forEach((s: any) => {
          let val = s.value;
          if (s.type === "boolean") val = s.value === "true";
          if (s.type === "number") val = parseFloat(s.value);
          settingsMap[s.key] = val;
        });
        setLocalValues(settingsMap);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (key: string, type: string, group: string) => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const value = localValues[key];
      const res = await fetch(`/api/settings/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value, type, group })
      });
      if (res.ok) {
        // Success indicator could be added here
      } else {
        alert("فشل الحفظ");
      }
    } catch (e) {
      console.error(e);
      alert("فشل الحفظ");
    } finally {
      setSaving(false);
    }
  };

  if (!isOwner && !isManager && !isAdmin) {
    return <ProtectedPage section="settings"><div className="py-20 text-center text-rose-500">غير مصرح لك بمشاهدة هذه الصفحة</div></ProtectedPage>;
  }

  const currentSettings = DEFAULT_SETTINGS_MAP[activeTab] || [];

  return (
    <ProtectedPage section="settings">
      <div className="mx-auto max-w-5xl py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-white">إعدادات النظام</h1>
          <p className="mt-2 text-slate-400">تحكم في هوية النظام، الثوابت، والسلوك التشغيلي بالكامل.</p>
          {isOwner && <p className="mt-2 text-amber-500 text-sm font-bold">أنت في وضع المراقبة. بصفتك مالك النظام لا يمكنك التعديل المباشر.</p>}
          {isAdmin && <p className="mt-2 text-sky-500 text-sm font-bold">بصفتك نائب المدير، تملك صلاحيات تعديل محدودة.</p>}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-4 mb-6 scrollbar-hide">
          {SETTING_GROUPS.map(group => (
            <button
              key={group.id}
              onClick={() => setActiveTab(group.id)}
              className={`shrink-0 rounded-2xl px-6 py-3 text-sm font-bold transition-all ${activeTab === group.id
                ? "bg-sky-500 text-white shadow-lg shadow-sky-500/20"
                : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white"
                }`}
            >
              {group.label}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {loading ? (
            <div className="py-20 text-center text-sky-400 animate-pulse">جارٍ تحميل الإعدادات...</div>
          ) : currentSettings.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-12 text-center text-slate-500">
              لا توجد إعدادات مخصصة لهذا القسم حالياً في قاعدة البيانات.
            </div>
          ) : (
            currentSettings.map(s => (
              <div key={s.key} className="rounded-3xl border border-white/10 bg-white/5 p-6 hover:border-white/20 transition-all">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white">{s.label}</h3>
                    <p className="text-sm text-slate-400">{s.description}</p>
                    <code className="mt-1 block text-[10px] text-slate-600 font-mono">{s.key}</code>
                  </div>

                  <div className="flex items-center gap-4">
                    {s.type === "boolean" ? (
                      <button
                        disabled={!canEdit}
                        onClick={() => {
                          const newVal = !localValues[s.key];
                          setLocalValues(prev => ({ ...prev, [s.key]: newVal }));
                          if (canEdit) handleSave(s.key, s.type, activeTab);
                        }}
                        className={`h-7 w-14 rounded-full p-1 transition-all disabled:opacity-50 ${localValues[s.key] ? 'bg-sky-500' : 'bg-slate-700'}`}
                      >
                        <div className={`h-5 w-5 rounded-full bg-white transition-all ${localValues[s.key] ? 'translate-x-7' : 'translate-x-0'}`} />
                      </button>
                    ) : (
                      <input
                        type={s.type === "number" ? "number" : "text"}
                        value={localValues[s.key] ?? ""}
                        disabled={!canEdit}
                        onChange={e => setLocalValues(prev => ({ ...prev, [s.key]: e.target.value }))}
                        onBlur={() => { if (canEdit) handleSave(s.key, s.type, activeTab); }}
                        className="rounded-xl border border-white/10 bg-slate-900 px-4 py-2 text-white outline-none focus:border-sky-500 w-full md:w-64 disabled:opacity-50"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Additional Actions for System Tab */}
          {activeTab === "system" && canEdit && (
            <div className="mt-8 rounded-3xl border border-sky-500/30 bg-sky-500/5 p-6">
              <h3 className="text-xl font-bold text-white mb-4">أدوات النظام المتقدمة</h3>
              <div className="flex flex-col md:flex-row gap-4">
                <button
                  onClick={async () => {
                    if (!confirm("هل أنت متأكد من إنشاء نسخة احتياطية الآن؟")) return;
                    try {
                      const res = await fetch('/api/backup', { method: 'POST' });
                      if (res.ok) {
                        alert("تم إنشاء النسخة بنجاح وسيتم رفعها للسحابة.");
                      } else {
                        alert("حدث خطأ أثناء إنشاء النسخة.");
                      }
                    } catch (e) {
                      alert("فشل الاتصال بالخادم.");
                    }
                  }}
                  className="flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 font-bold text-white transition-all hover:bg-sky-500"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                  إنشاء نسخة احتياطية
                </button>
                <button
                  onClick={() => alert("يرجى التواصل مع الدعم الفني لاستعادة قاعدة البيانات الحية لتفادي فقدان بيانات الجلسات النشطة.")}
                  className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-6 py-3 font-bold text-white transition-all hover:bg-slate-700"
                >
                  <svg className="h-5 w-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  استعادة نسخة
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ProtectedPage>
  );
}
