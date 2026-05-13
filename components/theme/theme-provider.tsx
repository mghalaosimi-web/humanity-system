"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type ThemeName = "executive-dark" | "compact-pro" | "medical-clean" | "royal-gold" | "midnight-blue";
export type AccentColor = "emerald" | "sky" | "amber" | "rose" | "violet" | "gold" | "cyan" | "royal";
export type TopBarMode = "top" | "bottom" | "auto";
export type FontScale = "sm" | "md" | "lg";
export type InterfaceDensity = "comfortable" | "compact" | "ultra-compact";

type AppearanceSettings = {
  theme: ThemeName;
  accent: AccentColor;
  topBarMode: TopBarMode;
  topBarFixed: boolean;
  fontScale: FontScale;
  density: InterfaceDensity;
  animationsEnabled: boolean;
};

interface ThemeContextValue extends AppearanceSettings {
  mode: "dark" | "light";
  setMode: (mode: "dark" | "light") => void;
  setThemeName: (theme: ThemeName) => void;
  setAccent: (accent: AccentColor) => void;
  setTopBarMode: (mode: TopBarMode) => void;
  setTopBarFixed: (fixed: boolean) => void;
  setFontScale: (scale: FontScale) => void;
  setDensity: (density: InterfaceDensity) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  toggleMode: () => void;
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "humanity-system.appearance";

const themeDefaults: Record<
  ThemeName,
  {
    surface: {
      appBg: string;
      appBgSoft: string;
      surface1: string;
      surface2: string;
      surface3: string;
      border: string;
      textPrimary: string;
      textMuted: string;
      textSoft: string;
      shadow: string;
      glow: string;
    };
    accent: AccentColor;
  }
> = {
  "executive-dark": {
    accent: "sky",
    surface: {
      appBg: "#050D18",
      appBgSoft: "#081524",
      surface1: "rgba(10, 20, 36, 0.88)",
      surface2: "rgba(14, 28, 48, 0.96)",
      surface3: "rgba(22, 42, 70, 0.8)",
      border: "rgba(148, 163, 184, 0.12)",
      textPrimary: "#f8fafc",
      textMuted: "#94a3b8",
      textSoft: "#cbd5e1",
      shadow: "0 20px 60px rgba(0, 0, 0, 0.35)",
      glow: "rgba(14, 165, 233, 0.15)",
    },
  },
  "compact-pro": {
    accent: "emerald",
    surface: {
      appBg: "#06111F",
      appBgSoft: "#09172A",
      surface1: "rgba(12, 24, 42, 0.88)",
      surface2: "rgba(16, 32, 54, 0.96)",
      surface3: "rgba(26, 50, 82, 0.8)",
      border: "rgba(148, 163, 184, 0.14)",
      textPrimary: "#f1f5f9",
      textMuted: "#94a3b8",
      textSoft: "#cbd5e1",
      shadow: "0 15px 45px rgba(0, 0, 0, 0.3)",
      glow: "rgba(16, 185, 129, 0.12)",
    },
  },
  "medical-clean": {
    accent: "cyan",
    surface: {
      appBg: "#edf4f8",
      appBgSoft: "#f8fbfd",
      surface1: "rgba(255, 255, 255, 0.92)",
      surface2: "rgba(248, 250, 252, 0.98)",
      surface3: "rgba(226, 232, 240, 0.85)",
      border: "rgba(15, 23, 42, 0.1)",
      textPrimary: "#0f172a",
      textMuted: "#475569",
      textSoft: "#334155",
      shadow: "0 15px 50px rgba(100, 116, 139, 0.15)",
      glow: "rgba(6, 182, 212, 0.12)",
    },
  },
  "royal-gold": {
    accent: "gold",
    surface: {
      appBg: "#0A090D",
      appBgSoft: "#111016",
      surface1: "rgba(20, 18, 26, 0.88)",
      surface2: "rgba(28, 26, 36, 0.96)",
      surface3: "rgba(42, 38, 56, 0.8)",
      border: "rgba(212, 175, 55, 0.15)",
      textPrimary: "#fcfaf4",
      textMuted: "#bfb69e",
      textSoft: "#e3dbca",
      shadow: "0 25px 80px rgba(0, 0, 0, 0.45)",
      glow: "rgba(212, 175, 55, 0.18)",
    },
  },
  "midnight-blue": {
    accent: "royal",
    surface: {
      appBg: "#081829",
      appBgSoft: "#0B1D2A",
      surface1: "rgba(14, 30, 50, 0.86)",
      surface2: "rgba(18, 40, 66, 0.95)",
      surface3: "rgba(28, 60, 96, 0.78)",
      border: "rgba(96, 165, 250, 0.15)",
      textPrimary: "#f0f6fc",
      textMuted: "#8b9fb6",
      textSoft: "#c5d5e6",
      shadow: "0 24px 72px rgba(2, 6, 12, 0.35)",
      glow: "rgba(59, 130, 246, 0.2)",
    },
  },
};

const accentMap: Record<AccentColor, { accent: string; strong: string; ring: string }> = {
  emerald: { accent: "#34d399", strong: "#10b981", ring: "rgba(16, 185, 129, 0.18)" },
  sky: { accent: "#38bdf8", strong: "#0ea5e9", ring: "rgba(14, 165, 233, 0.18)" },
  amber: { accent: "#fbbf24", strong: "#d97706", ring: "rgba(245, 158, 11, 0.18)" },
  rose: { accent: "#fb7185", strong: "#e11d48", ring: "rgba(244, 63, 94, 0.18)" },
  violet: { accent: "#a78bfa", strong: "#7c3aed", ring: "rgba(124, 58, 237, 0.18)" },
  gold: { accent: "#d4af37", strong: "#b5942f", ring: "rgba(212, 175, 55, 0.18)" },
  cyan: { accent: "#22d3ee", strong: "#0891b2", ring: "rgba(6, 182, 212, 0.18)" },
  royal: { accent: "#60a5fa", strong: "#2563eb", ring: "rgba(59, 130, 246, 0.18)" },
};

const defaultAppearance: AppearanceSettings = {
  theme: "executive-dark",
  accent: themeDefaults["executive-dark"].accent,
  topBarMode: "top",
  topBarFixed: true,
  fontScale: "md",
  density: "comfortable",
  animationsEnabled: true,
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => {
    if (typeof window === "undefined") {
      return defaultAppearance;
    }

    const storedValue = window.localStorage.getItem(STORAGE_KEY);
    if (!storedValue) {
      return defaultAppearance;
    }

    try {
      const parsed = JSON.parse(storedValue) as Partial<AppearanceSettings>;
      // Basic validation for new theme values
      const validTheme = themeDefaults[parsed.theme as ThemeName] ? parsed.theme : "executive-dark";
      return {
        ...defaultAppearance,
        ...parsed,
        theme: validTheme as ThemeName,
      };
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      return defaultAppearance;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const themePalette = themeDefaults[appearance.theme].surface;
    const accentPalette = accentMap[appearance.accent] || accentMap["emerald"];

    root.dataset.theme = appearance.theme;
    root.dataset.fontScale = appearance.fontScale;
    root.dataset.density = appearance.density;
    root.dataset.animations = appearance.animationsEnabled ? "enabled" : "disabled";
    root.dataset.topBarMode = appearance.topBarMode;

    root.style.setProperty("--app-bg", themePalette.appBg);
    root.style.setProperty("--app-bg-soft", themePalette.appBgSoft);
    root.style.setProperty("--surface-1", themePalette.surface1);
    root.style.setProperty("--surface-2", themePalette.surface2);
    root.style.setProperty("--surface-3", themePalette.surface3);
    root.style.setProperty("--border-color", themePalette.border);
    root.style.setProperty("--text-primary", themePalette.textPrimary);
    root.style.setProperty("--text-muted", themePalette.textMuted);
    root.style.setProperty("--text-soft", themePalette.textSoft);
    root.style.setProperty("--panel-shadow", themePalette.shadow);
    root.style.setProperty("--theme-glow", themePalette.glow);
    root.style.setProperty("--accent", accentPalette.accent);
    root.style.setProperty("--accent-strong", accentPalette.strong);
    root.style.setProperty("--accent-ring", accentPalette.ring);

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  }, [appearance]);

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedMode = appearance.theme === "medical-clean" ? "light" : "dark";

    return {
      ...appearance,
      mode: resolvedMode,
      setMode: (mode) =>
        setAppearance((current) => ({
          ...current,
          theme: mode === "light" ? "medical-clean" : "executive-dark",
          accent: mode === "light" ? themeDefaults["medical-clean"].accent : themeDefaults["executive-dark"].accent,
        })),
      setThemeName: (theme) =>
        setAppearance((current) => ({
          ...current,
          theme,
          accent: themeDefaults[theme].accent,
        })),
      setAccent: (accent) => setAppearance((current) => ({ ...current, accent })),
      setTopBarMode: (topBarMode) => setAppearance((current) => ({ ...current, topBarMode })),
      setTopBarFixed: (topBarFixed) => setAppearance((current) => ({ ...current, topBarFixed })),
      setFontScale: (fontScale) => setAppearance((current) => ({ ...current, fontScale })),
      setDensity: (density) => setAppearance((current) => ({ ...current, density })),
      setAnimationsEnabled: (animationsEnabled) =>
        setAppearance((current) => ({ ...current, animationsEnabled })),
      toggleMode: () =>
        setAppearance((current) => {
          if (current.theme === "medical-clean") {
            return {
              ...current,
              theme: "executive-dark",
              accent: themeDefaults["executive-dark"].accent,
            };
          }
          return {
            ...current,
            theme: "medical-clean",
            accent: themeDefaults["medical-clean"].accent,
          };
        }),
      resetAppearance: () => setAppearance(defaultAppearance),
    };
  }, [appearance]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return context;
}

export const accentOptions: { value: AccentColor; label: string; className: string }[] = [
  { value: "emerald", label: "أخضر", className: "bg-emerald-400" },
  { value: "sky", label: "أزرق", className: "bg-sky-400" },
  { value: "gold", label: "ذهبي", className: "bg-[#d4af37]" },
  { value: "amber", label: "عنبر", className: "bg-amber-500" },
  { value: "rose", label: "وردي", className: "bg-rose-400" },
  { value: "violet", label: "بنفسجي", className: "bg-violet-400" },
  { value: "cyan", label: "سماوي", className: "bg-cyan-400" },
  { value: "royal", label: "أزرق ملكي", className: "bg-blue-500" },
];

export const themeOptions: { value: ThemeName; label: string; description: string }[] = [
  { value: "executive-dark", label: "Executive Dark", description: "وضع داكن أنيق ومناسب للاستخدام اليومي على الهاتف بنمط احترافي." },
  { value: "compact-pro", label: "Compact Pro", description: "واجهة فائقة الكثافة والاحترافية للمستخدمين المتقدمين." },
  { value: "medical-clean", label: "Medical Clean", description: "طابع طبي فاتح ونظيف يسهل قراءة البيانات." },
  { value: "royal-gold", label: "Royal Gold", description: "ألوان فخمة بطابع تنفيذي فاخر وتفاصيل ذهبية." },
  { value: "midnight-blue", label: "Midnight Blue", description: "أزرق ليلي عميق وهادئ للعمليات الإدارية المطولة." },
];