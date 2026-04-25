"use client";

import { accentOptions, themeOptions, useTheme } from "@/components/theme/theme-provider";

type TopNavQuickSettingsProps = {
  onClose: () => void;
};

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

  return (
    <div className="w-[min(30rem,calc(100vw-1rem))] rounded-[1.75rem] border border-[var(--border-color)] bg-[var(--surface-1)] p-5 shadow-2xl backdrop-blur-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div>
          <p className="text-sm font-black text-[var(--accent)]">إعدادات سريعة</p>
          <h3 className="mt-1 text-lg font-black">المظهر والشريط العلوي</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-sm font-bold text-[var(--text-muted)] transition hover:border-[var(--accent)]/40 hover:text-[var(--accent)]"
        >
          إغلاق
        </button>
      </div>

      <div className="space-y-5">
        <section>
          <p className="mb-3 text-sm font-black">الثيم</p>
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
          <div className="grid gap-3 sm:grid-cols-3">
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

        <section className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-3 text-sm font-black">مكان الشريط</p>
            <div className="grid gap-2">
              {[
                { value: "top", label: "أعلى الصفحة" },
                { value: "bottom", label: "أسفل الصفحة" },
                { value: "auto", label: "مخفي تلقائيًا" },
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
            <p className="mb-3 text-sm font-black">الإيقاع البصري</p>
            <div className="grid gap-2">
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
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTopBarFixed(!topBarFixed)}
            className={`rounded-2xl border px-4 py-3 text-right font-black transition ${
              topBarFixed
                ? "border-[var(--accent)] bg-[var(--accent)]/12"
                : "border-[var(--border-color)] bg-[var(--surface-2)]"
            }`}
          >
            {topBarFixed ? "الشريط ثابت أثناء التمرير" : "الشريط غير ثابت"}
          </button>
          <button
            type="button"
            onClick={() => setAnimationsEnabled(!animationsEnabled)}
            className={`rounded-2xl border px-4 py-3 text-right font-black transition ${
              animationsEnabled
                ? "border-[var(--accent)] bg-[var(--accent)]/12"
                : "border-[var(--border-color)] bg-[var(--surface-2)]"
            }`}
          >
            {animationsEnabled ? "الحركة مفعلة" : "الحركة معطلة"}
          </button>
        </section>
      </div>
    </div>
  );
}
