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
  density: "comfortable" | "compact";
};

const templatePresets: TemplatePreset[] = [
  { id: "erp", label: "قالب ERP إداري", description: "ألوان عملية ولوحة مضغوطة للإدارة اليومية.", theme: "admin", accent: "sky", density: "compact" },
  { id: "medical", label: "قالب طبي", description: "مظهر واضح لمتابعة المرضى والحالات والخدمات.", theme: "dark", accent: "sky", density: "comfortable" },
  { id: "finance", label: "قالب مالي", description: "تباين أعلى وأرقام أوضح للملفات المالية.", theme: "royal", accent: "gold", density: "compact" },
  { id: "pharmacy", label: "قالب صيدلية", description: "ألوان هادئة ومريحة للحركات الدوائية.", theme: "humanitarian", accent: "emerald", density: "compact" },
  { id: "reports", label: "قالب تقارير", description: "لوحة أدق لعرض الجداول والملخصات بسرعة.", theme: "light", accent: "sky", density: "comfortable" },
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

  const [activeTemplate, setActiveTemplate] = useState("erp");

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
    <div className="w-full rounded-[1.75rem] border border-[var(--border-color)] bg-[color-mix(in_srgb,var(--surface-1)_94%,#020617)] p-4 shadow-[0_28px_80px_rgba(2,8,23,0.45)] backdrop-blur-2xl md:w-[min(30rem,calc(100vw-1rem))] md:p-5">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div>
          <p className="text-sm font-black text-[var(--accent)]">الإعدادات السريعة</p>
          <h3 className="mt-1 text-lg font-black">المظهر والقوالب</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-sm font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
        >
          إغلاق
        </button>
      </div>

      <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
        <section>
          <p className="mb-3 text-sm font-black">المظهر</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {themeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setThemeName(option.value)}
                className={`rounded-2xl border p-4 text-right transition ${
                  theme === option.value
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                }`}
              >
                <div className="font-black">{option.label}</div>
                <div className="mt-1 text-xs leading-6 text-[var(--text-muted)]">{option.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-3 text-sm font-black">اللون الرئيسي</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {accentOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setAccent(option.value)}
                className={`rounded-2xl border px-4 py-3 text-right transition ${
                  accent === option.value
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                }`}
              >
                <span className={`mb-2 block h-7 w-7 rounded-full ${option.className}`} />
                <span className="text-sm font-black">{option.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="mb-3 text-sm font-black">كثافة الواجهة</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setDensity("comfortable")}
              className={`rounded-2xl border px-4 py-3 text-right text-sm font-black transition ${
                density === "comfortable"
                  ? "border-[var(--accent)] bg-[var(--accent)]/12"
                  : "border-[var(--border-color)] bg-[var(--surface-2)]"
              }`}
            >
              مريحة
            </button>
            <button
              type="button"
              onClick={() => setDensity("compact")}
              className={`rounded-2xl border px-4 py-3 text-right text-sm font-black transition ${
                density === "compact"
                  ? "border-[var(--accent)] bg-[var(--accent)]/12"
                  : "border-[var(--border-color)] bg-[var(--surface-2)]"
              }`}
            >
              مضغوطة
            </button>
          </div>
        </section>

        <section>
          <p className="mb-3 text-sm font-black">القوالب</p>
          <div className="grid gap-3">
            {templatePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyTemplate(preset)}
                className={`rounded-2xl border p-4 text-right transition ${
                  activeTemplate === preset.id
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                }`}
              >
                <div className="font-black">{preset.label}</div>
                <div className="mt-1 text-xs leading-6 text-[var(--text-muted)]">{preset.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-black">الشريط العلوي</p>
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
                  className={`rounded-xl border px-4 py-3 text-right text-sm font-black transition ${
                    topBarMode === option.value
                      ? "border-[var(--accent)] bg-[var(--accent)]/12"
                      : "border-[var(--border-color)] bg-[var(--surface-2)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 text-sm font-black">التنقل السفلي</p>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => setTopBarFixed(!topBarFixed)}
                className={`rounded-2xl border px-4 py-3 text-right text-sm font-black transition ${
                  topBarFixed
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                }`}
              >
                {topBarFixed ? "الهيدر ثابت أثناء التمرير" : "الهيدر غير ثابت"}
              </button>
              <button
                type="button"
                onClick={() => setAnimationsEnabled(!animationsEnabled)}
                className={`rounded-2xl border px-4 py-3 text-right text-sm font-black transition ${
                  animationsEnabled
                    ? "border-[var(--accent)] bg-[var(--accent)]/12"
                    : "border-[var(--border-color)] bg-[var(--surface-2)]"
                }`}
              >
                {animationsEnabled ? "الحركة مفعلة" : "الحركة معطلة"}
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-2 sm:grid-cols-2">
          <select
            value={fontScale}
            onChange={(event) => setFontScale(event.target.value as typeof fontScale)}
            className="field-control"
          >
            <option value="sm">خط أصغر</option>
            <option value="md">خط متوسط</option>
            <option value="lg">خط أكبر</option>
          </select>
          <select
            value={density}
            onChange={(event) => setDensity(event.target.value as typeof density)}
            className="field-control"
          >
            <option value="comfortable">كثافة مريحة</option>
            <option value="compact">كثافة مضغوطة</option>
          </select>
        </section>
      </div>
    </div>
  );
}
