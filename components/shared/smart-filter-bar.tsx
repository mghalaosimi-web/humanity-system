"use client";

import { ReactNode } from "react";
import ExportActions from "@/components/shared/export-actions";

interface FilterOption {
  value: string;
  label: string;
}

interface FilterDef {
  key: string;
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

interface SmartFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: FilterDef[];
  onExportPdf?: () => void;
  onExportExcel?: () => void;
  actions?: ReactNode;
}

export default function SmartFilterBar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = "بحث...",
  filters = [],
  onExportPdf,
  onExportExcel,
  actions,
}: SmartFilterBarProps) {
  const hasExport = !!onExportPdf || !!onExportExcel;

  return (
    <div className="flex w-full flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-end">
      {hasExport ? (
        <ExportActions onExportPdf={onExportPdf || (() => {})} onExportExcel={onExportExcel || (() => {})} />
      ) : null}

      <input
        type="text"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={searchPlaceholder}
        className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 lg:max-w-md"
      />

      {filters.map((filter) => (
        <div key={filter.key} className="w-full lg:w-auto">
          <select
            value={filter.value}
            onChange={(event) => filter.onChange(event.target.value)}
            className="hidden w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 lg:block"
          >
            <option value="all">{filter.label}</option>
            {filter.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="compact-chip-row lg:hidden">
            <button
              type="button"
              onClick={() => filter.onChange("all")}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                !filter.value || filter.value === "all"
                  ? "border-[var(--accent)]/45 bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)]"
              }`}
            >
              {filter.label}
            </button>
            {filter.options.map((opt) => {
              const active = filter.value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => filter.onChange(active ? "all" : opt.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-[var(--accent)]/45 bg-[var(--accent)]/15 text-[var(--accent)]"
                      : "border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-muted)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {actions}
    </div>
  );
}
