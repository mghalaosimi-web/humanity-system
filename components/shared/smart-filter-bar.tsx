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
    <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-end lg:justify-end">
      {hasExport ? (
        <ExportActions onExportPdf={onExportPdf || (() => {})} onExportExcel={onExportExcel || (() => {})} />
      ) : null}

      <input
        type="text"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={searchPlaceholder}
        className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/60 lg:max-w-md"
      />

      {filters.map((filter) => (
        <select
          key={filter.key}
          value={filter.value}
          onChange={(event) => filter.onChange(event.target.value)}
          className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]/60 lg:w-auto"
        >
          <option value="all">{filter.label}</option>
          {filter.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ))}

      {actions}
    </div>
  );
}
