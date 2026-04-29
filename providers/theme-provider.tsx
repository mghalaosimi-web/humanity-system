"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

type ThemeName = "dark-premium" | "royal-gold" | "blue-ocean" | "green-humanitarian" | "purple-night" | "light";
type Density = "comfortable" | "compact";
type FontSize = "small" | "medium" | "large";

interface ThemeContextValue {
  theme: ThemeName;
  density: Density;
  fontSize: FontSize;
  animationsEnabled: boolean;
  setTheme: (t: ThemeName) => void;
  setDensity: (d: Density) => void;
  setFontSize: (s: FontSize) => void;
  setAnimationsEnabled: (a: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "humanity-system.theme-settings";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [theme, setThemeState] = useState<ThemeName>("dark-premium");
  const [density, setDensityState] = useState<Density>("comfortable");
  const [fontSize, setFontSizeState] = useState<FontSize>("medium");
  const [animationsEnabled, setAnimationsEnabledState] = useState<boolean>(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.theme) setThemeState(parsed.theme);
        if (parsed.density) setDensityState(parsed.density);
        if (parsed.fontSize) setFontSizeState(parsed.fontSize);
        if (typeof parsed.animationsEnabled === "boolean") setAnimationsEnabledState(parsed.animationsEnabled);
      }
    } catch (e) {
      console.error("Failed to load theme settings", e);
    }
    setMounted(true);
  }, []);

  const saveSettings = (updates: Partial<ThemeContextValue>) => {
    try {
      const current = { theme, density, fontSize, animationsEnabled, ...updates };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (e) {
      // ignore
    }
  };

  const setTheme = (t: ThemeName) => {
    setThemeState(t);
    saveSettings({ theme: t });
  };
  const setDensity = (d: Density) => {
    setDensityState(d);
    saveSettings({ density: d });
  };
  const setFontSize = (s: FontSize) => {
    setFontSizeState(s);
    saveSettings({ fontSize: s });
  };
  const setAnimationsEnabled = (a: boolean) => {
    setAnimationsEnabledState(a);
    saveSettings({ animationsEnabled: a });
  };

  useEffect(() => {
    if (!mounted) return;
    
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-density", density);
    
    if (fontSize === "small") root.setAttribute("data-font-scale", "sm");
    else if (fontSize === "large") root.setAttribute("data-font-scale", "lg");
    else root.removeAttribute("data-font-scale");

    if (!animationsEnabled) root.setAttribute("data-animations", "disabled");
    else root.removeAttribute("data-animations");

  }, [theme, density, fontSize, animationsEnabled, mounted]);

  // Avoid hydration mismatch
  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <ThemeContext.Provider value={{ theme, density, fontSize, animationsEnabled, setTheme, setDensity, setFontSize, setAnimationsEnabled }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
