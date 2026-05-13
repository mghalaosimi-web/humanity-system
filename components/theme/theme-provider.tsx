"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type ThemeName = "dark" | "light" | "royal" | "admin" | "humanitarian";
export type AccentColor = "emerald" | "sky" | "amber" | "rose" | "violet" | "gold";
export type TopBarMode = "top" | "bottom" | "auto";
export type FontScale = "sm" | "md" | "lg";
export type InterfaceDensity = "comfortable" | "compact";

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
  dark: {
    accent: "emerald",
    surface: {
      appBg: "#04111f",
      appBgSoft: "#081726",
      surface1: "rgba(7, 17, 31, 0.82)",
      surface2: "rgba(10, 22, 39, 0.94)",
      surface3: "rgba(24, 40, 61, 0.78)",
      border: "rgba(148, 163, 184, 0.16)",
      textPrimary: "#edf4ff",
      textMuted: "#93a4ba",
      textSoft: "#d3deeb",
      shadow: "0 30px 90px rgba(2, 8, 23, 0.28)",
      glow: "rgba(16, 185, 129, 0.22)",
    },
  },
  light: {
    accent: "sky",
    surface: {
      appBg: "#edf4f8",
      appBgSoft: "#f8fbfd",
      surface1: "rgba(255, 255, 255, 0.88)",
      surface2: "rgba(248, 250, 252, 0.97)",
      surface3: "rgba(226, 232, 240, 0.82)",
      border: "rgba(15, 23, 42, 0.12)",
      textPrimary: "#0f172a",
      textMuted: "#526277",
      textSoft: "#334155",
      shadow: "0 22px 72px rgba(148, 163, 184, 0.22)",
      glow: "rgba(14, 165, 233, 0.16)",
    },
  },
  royal: {
    accent: "gold",
    surface: {
      appBg: "#090811",
      appBgSoft: "#120e1f",
      surface1: "rgba(18, 14, 31, 0.84)",
      surface2: "rgba(24, 18, 39, 0.95)",
      surface3: "rgba(48, 36, 79, 0.76)",
      border: "rgba(240, 200, 120, 0.18)",
      textPrimary: "#f7f1df",
      textMuted: "#c8b893",
      textSoft: "#f5dfb4",
      shadow: "0 32px 100px rgba(5, 3, 12, 0.45)",
      glow: "rgba(234, 179, 8, 0.22)",
    },
  },
  admin: {
    accent: "sky",
    surface: {
      appBg: "#06111f",
      appBgSoft: "#0a1930",
      surface1: "rgba(9, 21, 39, 0.84)",
      surface2: "rgba(12, 27, 48, 0.95)",
      surface3: "rgba(21, 45, 77, 0.78)",
      border: "rgba(96, 165, 250, 0.18)",
      textPrimary: "#ecf5ff",
      textMuted: "#9ab0c8",
      textSoft: "#dbeafe",
      shadow: "0 28px 88px rgba(4, 11, 23, 0.32)",
      glow: "rgba(14, 165, 233, 0.26)",
    },
  },
  humanitarian: {
    accent: "emerald",
    surface: {
      appBg: "#07150f",
      appBgSoft: "#0c2118",
      surface1: "rgba(10, 27, 21, 0.84)",
      surface2: "rgba(12, 35, 27, 0.95)",
      surface3: "rgba(22, 56, 44, 0.78)",
      border: "rgba(52, 211, 153, 0.18)",
      textPrimary: "#ecfff7",
      textMuted: "#9ec8bb",
      textSoft: "#d1fae5",
      shadow: "0 28px 88px rgba(4, 12, 9, 0.32)",
      glow: "rgba(45, 212, 191, 0.22)",
    },
  },
};

const accentMap: Record<AccentColor, { accent: string; strong: string; ring: string }> = {
  emerald: { accent: "#34d399", strong: "#10b981", ring: "rgba(16, 185, 129, 0.18)" },
  sky: { accent: "#38bdf8", strong: "#0284c7", ring: "rgba(14, 165, 233, 0.18)" },
  amber: { accent: "#fbbf24", strong: "#d97706", ring: "rgba(245, 158, 11, 0.18)" },
  rose: { accent: "#fb7185", strong: "#e11d48", ring: "rgba(244, 63, 94, 0.18)" },
  violet: { accent: "#a78bfa", strong: "#7c3aed", ring: "rgba(124, 58, 237, 0.18)" },
  gold: { accent: "#f4c74d", strong: "#d4a72c", ring: "rgba(234, 179, 8, 0.18)" },
};

const defaultAppearance: AppearanceSettings = {
  theme: "dark",
  accent: themeDefaults.dark.accent,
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
      return {
        ...defaultAppearance,
        ...(JSON.parse(storedValue) as Partial<AppearanceSettings>),
      };
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      return defaultAppearance;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const themePalette = themeDefaults[appearance.theme].surface;
    const accentPalette = accentMap[appearance.accent];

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
    const resolvedMode = appearance.theme === "light" ? "light" : "dark";

    return {
      ...appearance,
      mode: resolvedMode,
      setMode: (mode) =>
        setAppearance((current) => ({
          ...current,
          theme: mode,
          accent: mode === "light" ? "sky" : current.theme === "light" ? themeDefaults.dark.accent : current.accent,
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
          if (current.theme === "light") {
            return {
              ...current,
              theme: "dark",
              accent: themeDefaults.dark.accent,
            };
          }

          return {
            ...current,
            theme: "light",
            accent: themeDefaults.light.accent,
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
  { value: "emerald", label: "أخضر إنساني", className: "bg-emerald-400" },
  { value: "sky", label: "أزرق إداري", className: "bg-sky-400" },
  { value: "gold", label: "ذهبي فاخر", className: "bg-amber-300" },
  { value: "amber", label: "عنبر دافئ", className: "bg-amber-500" },
  { value: "rose", label: "وردي ناعم", className: "bg-rose-400" },
  { value: "violet", label: "بنفسجي تقني", className: "bg-violet-400" },
];

export const themeOptions: { value: ThemeName; label: string; description: string }[] = [
  { value: "dark", label: "داكن احترافي", description: "وضع داكن أنيق ومناسب للاستخدام اليومي على الهاتف." },
  { value: "light", label: "فاتح نظيف", description: "واجهة مضيئة وواضحة للعرض السريع." },
  { value: "royal", label: "Royal / Premium", description: "ألوان فخمة بطابع تنفيذي فاخر." },
  { value: "admin", label: "أزرق إداري", description: "مناسب للوحة ERP وعمليات الإدارة." },
  { value: "humanitarian", label: "أخضر إنساني", description: "هوية دافئة تناسب العمل الإنساني." },
];