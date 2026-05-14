"use client";

import { accentOptions, themeOptions, useTheme } from "@/components/theme/theme-provider";

type TopNavQuickSettingsProps = {
  onClose: () => void;
};

const layoutOptions = [
  { value: "native", label: "Native", description: "مضغوط ومشابه لتطبيقات الهاتف." },
  { value: "stacked", label: "Stacked", description: "مسافات أوسع وترتيب أكثر هدوءًا." },
] as const;

const radiusOptions = [
  { value: "soft", label: "ناعم" },
  { value: "rounded", label: "متوازن" },
  { value: "pill", label: "فاخر" },
] as const;

const glowOptions = [
  { value: "low", label: "هادئ" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "قوي" },
] as const;

const presetOptions = [
  {
    id: "premium",
    title: "Premium Mode",
    subtitle: "الوضع الافتراضي",
    theme: "premium",
    accent: "cyan",
    density: "compact",
    glowIntensity: "medium",
  },
  {
    id: "medical",
    title: "Medical Mode",
    subtitle: "هدوء طبي",
    theme: "medical",
    accent: "emerald",
    density: "compact",
    glowIntensity: "low",
  },
  {
    id: "midnight",
    title: "Midnight Mode",
    subtitle: "ليلي عميق",
    theme: "midnight",
    accent: "royal",
    density: "ultra-compact",
    glowIntensity: "medium",
  },
  {
    id: "royal-gold",
    title: "Royal Gold",
    subtitle: "هوية تنفيذية",
    theme: "royal-gold",
    accent: "gold",
    density: "comfortable",
    glowIntensity: "high",
  },
] as const;

export default function TopNavQuickSettings({ onClose }: TopNavQuickSettingsProps) {
  const {
    theme,
    accent,
    density,
    fontScale,
    topBarFixed,
    animationsEnabled,
    layoutMode,
    cardRadius,
    glowIntensity,
    sidebarStyle,
    headerStyle,
    setThemeName,
    setAccent,
    setDensity,
    setFontScale,
    setTopBarFixed,
    setAnimationsEnabled,
    setLayoutMode,
    setCardRadius,
    setGlowIntensity,
    setSidebarStyle,
    setHeaderStyle,
    resetAppearance,
  } = useTheme();

  return (
    <div className="mobile-sheet flex h-[84vh] w-full flex-col rounded-t-[2rem] p-5 md:h-auto md:w-[min(34rem,calc(100vw-1.25rem))] md:rounded-[1.7rem]">
      <div className="mb-2 flex justify-center md:hidden">
        <div className="h-1.5 w-12 rounded-full bg-white/10" />
      </div>

      <div className="mb-4 flex items-center justify-between">
        <div className="text-right">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[var(--accent)]">Appearance</p>
          <h2 className="mt-1 text-lg font-black text-[var(--text-primary)]">المظهر والإحساس</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-[var(--text-muted)]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="space-y-5 overflow-y-auto pr-1">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black">الأنماط الجاهزة</h3>
            <button type="button" onClick={resetAppearance} className="text-xs font-bold text-[var(--accent)]">
              إعادة الضبط
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {presetOptions.map((preset) => {
              const active = theme === preset.theme && accent === preset.accent;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setThemeName(preset.theme);
                    setAccent(preset.accent);
                    setDensity(preset.density);
                    setGlowIntensity(preset.glowIntensity);
                  }}
                  className={`rounded-[1.15rem] border p-3 text-right transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)]/12 shadow-[0_0_22px_var(--accent-ring)]"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <p className="text-sm font-black">{preset.title}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{preset.subtitle}</p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-black">الثيم والألوان</h3>
          <div className="grid gap-2">
            {themeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setThemeName(option.value)}
                className={`rounded-[1.1rem] border p-3 text-right transition ${
                  theme === option.value ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <p className="text-sm font-black">{option.label}</p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">{option.description}</p>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {accentOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setAccent(option.value)}
                className={`rounded-[1rem] border p-2.5 text-center transition ${
                  accent === option.value ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <span className={`mx-auto mb-2 block h-5 w-5 rounded-full ${option.className}`} />
                <span className="text-[11px] font-bold">{option.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <ControlGroup title="الكثافة">
            {[
              { value: "comfortable", label: "مريح" },
              { value: "compact", label: "مضغوط" },
              { value: "ultra-compact", label: "شديد" },
            ].map((option) => (
              <MiniToggle
                key={option.value}
                active={density === option.value}
                onClick={() => setDensity(option.value as typeof density)}
                label={option.label}
              />
            ))}
          </ControlGroup>

          <ControlGroup title="حجم الخط">
            {[
              { value: "sm", label: "صغير" },
              { value: "md", label: "قياسي" },
              { value: "lg", label: "كبير" },
            ].map((option) => (
              <MiniToggle
                key={option.value}
                active={fontScale === option.value}
                onClick={() => setFontScale(option.value as typeof fontScale)}
                label={option.label}
              />
            ))}
          </ControlGroup>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <ControlGroup title="وضع التخطيط">
            {layoutOptions.map((option) => (
              <MiniToggle
                key={option.value}
                active={layoutMode === option.value}
                onClick={() => setLayoutMode(option.value)}
                label={option.label}
              />
            ))}
          </ControlGroup>

          <ControlGroup title="استدارة البطاقات">
            {radiusOptions.map((option) => (
              <MiniToggle
                key={option.value}
                active={cardRadius === option.value}
                onClick={() => setCardRadius(option.value)}
                label={option.label}
              />
            ))}
          </ControlGroup>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <ControlGroup title="شدة الوهج">
            {glowOptions.map((option) => (
              <MiniToggle
                key={option.value}
                active={glowIntensity === option.value}
                onClick={() => setGlowIntensity(option.value)}
                label={option.label}
              />
            ))}
          </ControlGroup>

          <ControlGroup title="أسلوب اللوحات">
            {[
              { value: "floating", label: "عائم" },
              { value: "panel", label: "ممتد" },
            ].map((option) => (
              <MiniToggle
                key={option.value}
                active={sidebarStyle === option.value}
                onClick={() => setSidebarStyle(option.value as typeof sidebarStyle)}
                label={option.label}
              />
            ))}
          </ControlGroup>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <ControlGroup title="نمط الهيدر">
            {[
              { value: "glass", label: "Glass" },
              { value: "solid", label: "Solid" },
            ].map((option) => (
              <MiniToggle
                key={option.value}
                active={headerStyle === option.value}
                onClick={() => setHeaderStyle(option.value as typeof headerStyle)}
                label={option.label}
              />
            ))}
          </ControlGroup>

          <ControlGroup title="خيارات عامة">
            <MiniToggle active={topBarFixed} onClick={() => setTopBarFixed(!topBarFixed)} label={topBarFixed ? "هيدر ثابت" : "هيدر حر"} />
            <MiniToggle active={animationsEnabled} onClick={() => setAnimationsEnabled(!animationsEnabled)} label={animationsEnabled ? "الحركة مفعلة" : "الحركة معطلة"} />
          </ControlGroup>
        </section>
      </div>
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[1.1rem] border border-white/10 bg-white/[0.03] p-3">
      <p className="mb-2 text-[11px] font-black text-[var(--text-muted)]">{title}</p>
      <div className="grid gap-2">{children}</div>
    </div>
  );
}

function MiniToggle({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[0.95rem] border px-3 py-2 text-xs font-bold transition ${
        active ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text-primary)]" : "border-white/10 bg-white/[0.02] text-[var(--text-soft)]"
      }`}
    >
      {label}
    </button>
  );
}
