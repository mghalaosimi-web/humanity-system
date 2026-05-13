"use client";

import { useEffect, useState } from "react";
import { accentOptions, themeOptions, useTheme } from "@/components/theme/theme-provider";

type TopNavQuickSettingsProps = {
  onClose: () => void;
};

type TemplatePreset = {
  id: string;
  label: string;
  description: string;
  theme: Parameters<ReturnType<typeof useTheme>["setThemeName"]>[0];
  accent: Parameters<ReturnType<typeof useTheme>["setAccent"]>[0];
  density: "comfortable" | "compact" | "ultra-compact";
};

const templatePresets: TemplatePreset[] = [
  { id: "executive-dark", label: "داكن احترافي", description: "ألوان عميقة ومريحة، كثافة معتدلة.", theme: "executive-dark", accent: "sky", density: "comfortable" },
  { id: "compact-pro", label: "مضغوط متقدم", description: "واجهة كثيفة جداً لاستيعاب بيانات هائلة.", theme: "compact-pro", accent: "emerald", density: "ultra-compact" },
  { id: "medical-clean", label: "طبي نقي", description: "فاتح وأنيق لسهولة القراءة السريعة.", theme: "medical-clean", accent: "cyan", density: "compact" },
  { id: "royal-gold", label: "ملكي فاخر", description: "ألوان ملكية بلمسات ذهبية للإدارة العليا.", theme: "royal-gold", accent: "gold", density: "comfortable" },
  { id: "midnight-blue", label: "أزرق منتصف الليل", description: "مريح للعمل لساعات طويلة دون إرهاق.", theme: "midnight-blue", accent: "royal", density: "compact" },
];

const templateStorageKey = "humanity-system.appearance-template";

export default function TopNavQuickSettings({ onClose }: TopNavQuickSettingsProps) {
  const {
    theme,
    accent,
    topBarMode,
    topBarFixed,
    fontScale,
    density,
    animationsEnabled,
    setThemeName,
    setAccent,
    setTopBarMode,
    setTopBarFixed,
    setFontScale,
    setDensity,
    setAnimationsEnabled,
  } = useTheme();

  const [activeTemplate, setActiveTemplate] = useState("executive-dark");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const stored = window.localStorage.getItem(templateStorageKey);
    if (stored) {
      setActiveTemplate(stored);
    }
  }, []);

  const applyTemplate = (preset: TemplatePreset) => {
    setThemeName(preset.theme);
    setAccent(preset.accent);
    setDensity(preset.density);
    setTopBarMode("top");
    setTopBarFixed(true);
    setActiveTemplate(preset.id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(templateStorageKey, preset.id);
    }
  };

  return (
    <div className="flex h-[85vh] w-full flex-col rounded-t-[2rem] border border-[var(--border-color)] border-b-0 bg-[color-mix(in_srgb,var(--surface-1)_96%,#020617)] p-5 shadow-[0_-28px_80px_rgba(0,0,0,0.5)] md:h-auto md:w-[min(34rem,calc(100vw-1rem))] md:rounded-[1.75rem] md:border-b md:p-6 md:shadow-[0_28px_80px_rgba(0,0,0,0.5)]">
      <div className="mb-2 flex w-full items-center justify-center md:hidden">
        <div className="h-1.5 w-12 rounded-full bg-[var(--border-color)]" />
      </div>

      <div className="mb-5 flex items-center justify-between border-b border-[var(--border-color)] pb-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">الإعدادات السريعة</p>
          <h3 className="mt-1 text-xl font-black">المظهر والقوالب</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto pr-1 pb-4 md:max-h-[72vh] no-scrollbar">
        <section>
          <p className="mb-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">قوالب الواجهة المتكاملة</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {templatePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyTemplate(preset)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-right transition ${
                  activeTemplate === preset.id
                    ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-[0_8px_24px_var(--accent-ring)]"
                    : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40 hover:bg-[var(--surface-3)]"
                }`}
              >
                <div className="font-black text-sm">{preset.label}</div>
                <div className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)] compact-clamp-2">{preset.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">اللون الرئيسي</p>
          <div className="grid grid-cols-4 gap-2">
            {accentOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setAccent(option.value)}
                className={`flex flex-col items-center justify-center rounded-2xl border p-2.5 transition ${
                  accent === option.value
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40"
                }`}
              >
                <span className={`mb-1.5 block h-5 w-5 rounded-full shadow-inner ${option.className}`} />
                <span className="text-[10px] font-black">{option.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">كثافة الواجهة</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDensity("comfortable")}
              className={`rounded-2xl border p-3 text-center text-xs font-black transition ${
                density === "comfortable"
                  ? "border-[var(--accent)] bg-[var(--accent)]/10"
                  : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40"
              }`}
            >
              مريحة
            </button>
            <button
              type="button"
              onClick={() => setDensity("compact")}
              className={`rounded-2xl border p-3 text-center text-xs font-black transition ${
                density === "compact"
                  ? "border-[var(--accent)] bg-[var(--accent)]/10"
                  : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40"
              }`}
            >
              مضغوطة
            </button>
            <button
              type="button"
              onClick={() => setDensity("ultra-compact")}
              className={`rounded-2xl border p-3 text-center text-[11px] font-black transition ${
                density === "ultra-compact"
                  ? "border-[var(--accent)] bg-[var(--accent)]/10"
                  : "border-[var(--border-color)] bg-[var(--surface-2)] hover:border-[var(--accent)]/40"
              }`}
            >
              شديدة الضغط
            </button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">شريط التنقل</p>
            <div className="grid gap-2">
              {[
                { value: "top", label: "أعلى الصفحة" },
                { value: "bottom", label: "أسفل الصفحة" },
                { value: "auto", label: "تلقائي" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTopBarMode(option.value as typeof topBarMode)}
                  className={`rounded-xl border p-2.5 text-center text-xs font-black transition ${
                    topBarMode === option.value
                      ? "border-[var(--accent)] bg-[var(--accent)]/10"
                      : "border-[var(--border-color)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 text-xs font-black text-[var(--text-muted)] uppercase tracking-wider">خيارات إضافية</p>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => setTopBarFixed(!topBarFixed)}
                className={`rounded-xl border p-2.5 text-center text-xs font-black transition ${
                  topBarFixed
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                }`}
              >
                {topBarFixed ? "الهيدر ثابت أثناء التمرير" : "الهيدر غير ثابت"}
              </button>
              <button
                type="button"
                onClick={() => setAnimationsEnabled(!animationsEnabled)}
                className={`rounded-xl border p-2.5 text-center text-xs font-black transition ${
                  animationsEnabled
                    ? "border-[var(--accent)] bg-[var(--accent)]/10"
                    : "border-[var(--border-color)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                }`}
              >
                {animationsEnabled ? "الحركة مفعلة" : "الحركة معطلة"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
