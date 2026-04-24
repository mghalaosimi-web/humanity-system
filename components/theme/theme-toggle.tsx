"use client";

import { useTheme } from "@/components/theme/theme-provider";

export default function ThemeToggle() {
  const { mode, toggleMode } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleMode}
      className="hover-lift rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]"
    >
      {mode === "dark" ? "تفعيل الفاتح" : "تفعيل الداكن"}
    </button>
  );
}
