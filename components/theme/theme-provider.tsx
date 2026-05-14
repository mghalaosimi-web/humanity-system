"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type ThemeName = "midnight" | "premium" | "medical" | "royal-gold";
export type AccentColor = "cyan" | "gold" | "royal" | "emerald";
export type TopBarMode = "top" | "bottom" | "auto";
export type FontScale = "sm" | "md" | "lg";
export type InterfaceDensity = "comfortable" | "compact" | "ultra-compact";
export type SidebarStyle = "floating" | "panel";
export type HeaderStyle = "glass" | "solid";
export type LayoutMode = "native" | "stacked";
export type CardRadius = "soft" | "rounded" | "pill";
export type GlowIntensity = "low" | "medium" | "high";

type AppearanceSettings = {
  theme: ThemeName;
  accent: AccentColor;
  topBarMode: TopBarMode;
  topBarFixed: boolean;
  fontScale: FontScale;
  density: InterfaceDensity;
  animationsEnabled: boolean;
  sidebarStyle: SidebarStyle;
  headerStyle: HeaderStyle;
  layoutMode: LayoutMode;
  cardRadius: CardRadius;
  glowIntensity: GlowIntensity;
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
  setSidebarStyle: (style: SidebarStyle) => void;
  setHeaderStyle: (style: HeaderStyle) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setCardRadius: (radius: CardRadius) => void;
  setGlowIntensity: (intensity: GlowIntensity) => void;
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
  midnight: {
    accent: "cyan",
    surface: {
      appBg: "#06111F",
      appBgSoft: "#081320",
      surface1: "rgba(8, 19, 32, 0.82)",
      surface2: "rgba(11, 25, 42, 0.94)",
      surface3: "rgba(15, 33, 54, 0.88)",
      border: "rgba(120, 162, 214, 0.16)",
      textPrimary: "#f8fbff",
      textMuted: "#8ea3bb",
      textSoft: "#d2deeb",
      shadow: "0 22px 52px rgba(1, 9, 20, 0.42)",
      glow: "rgba(34, 211, 238, 0.18)",
    },
  },
  premium: {
    accent: "cyan",
    surface: {
      appBg: "#07101C",
      appBgSoft: "#0A1727",
      surface1: "rgba(11, 21, 36, 0.84)",
      surface2: "rgba(14, 28, 48, 0.95)",
      surface3: "rgba(22, 41, 68, 0.88)",
      border: "rgba(93, 134, 185, 0.16)",
      textPrimary: "#f6fbff",
      textMuted: "#92a6bf",
      textSoft: "#d8e3ef",
      shadow: "0 26px 68px rgba(0, 0, 0, 0.42)",
      glow: "rgba(56, 189, 248, 0.17)",
    },
  },
  medical: {
    accent: "emerald",
    surface: {
      appBg: "#081623",
      appBgSoft: "#0C1C2A",
      surface1: "rgba(9, 24, 36, 0.84)",
      surface2: "rgba(12, 32, 47, 0.94)",
      surface3: "rgba(18, 44, 61, 0.88)",
      border: "rgba(102, 186, 169, 0.18)",
      textPrimary: "#f7fffe",
      textMuted: "#94b5b0",
      textSoft: "#d7ebe7",
      shadow: "0 24px 62px rgba(0, 12, 14, 0.42)",
      glow: "rgba(52, 211, 153, 0.18)",
    },
  },
  "royal-gold": {
    accent: "gold",
    surface: {
      appBg: "#090F19",
      appBgSoft: "#101826",
      surface1: "rgba(16, 24, 38, 0.86)",
      surface2: "rgba(21, 31, 48, 0.95)",
      surface3: "rgba(33, 45, 66, 0.88)",
      border: "rgba(212, 175, 55, 0.2)",
      textPrimary: "#fffaf0",
      textMuted: "#c7b793",
      textSoft: "#efe4cb",
      shadow: "0 26px 70px rgba(4, 6, 12, 0.5)",
      glow: "rgba(212, 175, 55, 0.18)",
    },
  },
};

const accentMap: Record<AccentColor, { accent: string; strong: string; ring: string; gold: string }> = {
  cyan: { accent: "#4FD8FF", strong: "#15B7E8", ring: "rgba(79, 216, 255, 0.2)", gold: "#F4C96C" },
  gold: { accent: "#F4C96C", strong: "#D9A83E", ring: "rgba(244, 201, 108, 0.22)", gold: "#F4C96C" },
  royal: { accent: "#73B4FF", strong: "#3A8BFF", ring: "rgba(115, 180, 255, 0.22)", gold: "#F2C05A" },
  emerald: { accent: "#55D4AE", strong: "#28B488", ring: "rgba(85, 212, 174, 0.22)", gold: "#EFC96A" },
};

const defaultAppearance: AppearanceSettings = {
  theme: "premium",
  accent: "cyan",
  topBarMode: "top",
  topBarFixed: true,
  fontScale: "md",
  density: "compact",
  animationsEnabled: true,
  sidebarStyle: "floating",
  headerStyle: "glass",
  layoutMode: "native",
  cardRadius: "rounded",
  glowIntensity: "medium",
};

const radiusMap: Record<CardRadius, { panel: string; card: string; button: string }> = {
  soft: { panel: "1rem", card: "0.9rem", button: "0.85rem" },
  rounded: { panel: "1.35rem", card: "1.1rem", button: "1rem" },
  pill: { panel: "1.6rem", card: "1.35rem", button: "999px" },
};

const glowMap: Record<GlowIntensity, number> = {
  low: 0.1,
  medium: 0.18,
  high: 0.28,
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => {
    if (typeof window === "undefined") {
      return defaultAppearance;
    }

    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return defaultAppearance;
    }

    try {
      const parsed = JSON.parse(stored) as Partial<AppearanceSettings>;
      return {
        ...defaultAppearance,
        ...parsed,
        theme: themeDefaults[parsed.theme as ThemeName] ? (parsed.theme as ThemeName) : defaultAppearance.theme,
      };
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
      return defaultAppearance;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    const palette = themeDefaults[appearance.theme];
    const accentPalette = accentMap[appearance.accent];
    const radii = radiusMap[appearance.cardRadius];
    const glowOpacity = glowMap[appearance.glowIntensity];
    const themeGlow = palette.surface.glow.replace(/[\d.]+\)$/u, `${glowOpacity})`);

    root.dataset.theme = appearance.theme;
    root.dataset.fontScale = appearance.fontScale;
    root.dataset.density = appearance.density;
    root.dataset.animations = appearance.animationsEnabled ? "enabled" : "disabled";
    root.dataset.topBarMode = appearance.topBarMode;
    root.dataset.sidebarStyle = appearance.sidebarStyle;
    root.dataset.headerStyle = appearance.headerStyle;
    root.dataset.layoutMode = appearance.layoutMode;
    root.dataset.cardRadius = appearance.cardRadius;
    root.dataset.glowIntensity = appearance.glowIntensity;

    root.style.setProperty("--app-bg", palette.surface.appBg);
    root.style.setProperty("--app-bg-soft", palette.surface.appBgSoft);
    root.style.setProperty("--surface-1", palette.surface.surface1);
    root.style.setProperty("--surface-2", palette.surface.surface2);
    root.style.setProperty("--surface-3", palette.surface.surface3);
    root.style.setProperty("--border-color", palette.surface.border);
    root.style.setProperty("--text-primary", palette.surface.textPrimary);
    root.style.setProperty("--text-muted", palette.surface.textMuted);
    root.style.setProperty("--text-soft", palette.surface.textSoft);
    root.style.setProperty("--panel-shadow", palette.surface.shadow);
    root.style.setProperty("--theme-glow", themeGlow);
    root.style.setProperty("--accent", accentPalette.accent);
    root.style.setProperty("--accent-strong", accentPalette.strong);
    root.style.setProperty("--accent-ring", accentPalette.ring);
    root.style.setProperty("--brand-gold", accentPalette.gold);
    root.style.setProperty("--text", palette.surface.textPrimary);
    root.style.setProperty("--muted", palette.surface.textMuted);
    root.style.setProperty("--radius-panel", radii.panel);
    root.style.setProperty("--radius-card", radii.card);
    root.style.setProperty("--radius-button", radii.button);

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  }, [appearance]);

  const value = useMemo<ThemeContextValue>(() => {
    const mode = "dark";

    return {
      ...appearance,
      mode,
      setMode: () => undefined,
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
      setAnimationsEnabled: (animationsEnabled) => setAppearance((current) => ({ ...current, animationsEnabled })),
      setSidebarStyle: (sidebarStyle) => setAppearance((current) => ({ ...current, sidebarStyle })),
      setHeaderStyle: (headerStyle) => setAppearance((current) => ({ ...current, headerStyle })),
      setLayoutMode: (layoutMode) => setAppearance((current) => ({ ...current, layoutMode })),
      setCardRadius: (cardRadius) => setAppearance((current) => ({ ...current, cardRadius })),
      setGlowIntensity: (glowIntensity) => setAppearance((current) => ({ ...current, glowIntensity })),
      toggleMode: () => undefined,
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
  { value: "cyan", label: "سيان", className: "bg-cyan-400" },
  { value: "gold", label: "ذهبي", className: "bg-[#F4C96C]" },
  { value: "royal", label: "ملكي", className: "bg-blue-400" },
  { value: "emerald", label: "طبي", className: "bg-emerald-400" },
];

export const themeOptions: { value: ThemeName; label: string; description: string }[] = [
  { value: "premium", label: "Premium Mode", description: "النسخة الأساسية الداكنة بطابع ERP فاخر ومضغوط." },
  { value: "midnight", label: "Midnight Mode", description: "أزرق ليلي عميق مع وهج سيان هادئ للشاشات الطويلة." },
  { value: "medical", label: "Medical Mode", description: "توازن طبي أكثر هدوءًا مع لمسات خضراء مدروسة." },
  { value: "royal-gold", label: "Royal Gold", description: "هوية تنفيذية داكنة بلمسات ذهبية واضحة." },
];
