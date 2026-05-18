"use client";

import type { ReactNode } from "react";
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
    <div className="flex w-full flex-col gap-2.5">
      {hasExport ? (
        <ExportActions onExportPdf={onExportPdf || (() => {})} onExportExcel={onExportExcel || (() => {})} />
      ) : null}

      <div className="flex w-full flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-end">
        <input
          type="text"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={searchPlaceholder}
          className="field-control w-full h-10 px-3 text-sm placeholder:text-[var(--text-muted)] rounded-xl lg:max-w-md"
        />

        {filters.map((filter) => (
          <div key={filter.key} className="w-full lg:w-auto">
            <select
              value={filter.value}
              onChange={(event) => filter.onChange(event.target.value)}
              className="field-control hidden w-full lg:block lg:min-w-[10rem]"
            >
              <option value="all">{filter.label}</option>
              {filter.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="compact-chip-row flex flex-wrap gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => filter.onChange("all")}
                className={`rounded-full border px-4 py-2 min-h-[40px] text-sm font-bold transition ${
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
                    className={`rounded-full border px-4 py-2 min-h-[40px] text-sm font-bold transition ${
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

        {actions ? <div className="w-full lg:w-auto">{actions}</div> : null}
      </div>
    </div>
  );
}
