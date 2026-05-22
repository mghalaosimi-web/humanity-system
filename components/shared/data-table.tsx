import React, { ReactNode } from "react";

export interface ColumnDef {
  key: string;
  label: string;
  align?: "right" | "left" | "center";
}

export interface DataTableProps {
  columns?: ColumnDef[];
  children: ReactNode;
  minWidth?: string;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  pagination?: ReactNode;
  className?: string;
}

export default function DataTable({
  columns,
  children,
  minWidth = "1000px",
  title,
  description,
  actions,
  pagination,
  className = "",
}: DataTableProps) {
  return (
    <div className={`w-full rounded-2xl bg-slate-900/30 backdrop-blur-md border border-slate-800/80 overflow-hidden flex flex-col ${className}`} dir="rtl">
      {/* Table Header Section */}
      {(title || description || actions) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 border-b border-slate-800/50">
          <div className="flex flex-col gap-1">
            {title && (
              <h3 className="text-lg font-bold text-slate-100 tracking-wide">
                {title}
              </h3>
            )}
            {description && (
              <p className="text-xs text-slate-400">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {actions}
            </div>
          )}
        </div>
      )}

      {/* Table Scrollable Body */}
      <div className="w-full overflow-x-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
        <div className="inline-block min-w-full align-middle">
          {columns ? (
            <table className="w-full text-right" style={{ minWidth }}>
              <thead className="bg-slate-950/40 text-sm text-slate-300 border-b border-slate-800/50">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-4 font-bold ${
                        col.align === "center" ? "text-center" : col.align === "left" ? "text-left" : "text-right"
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{children}</tbody>
            </table>
          ) : (
            children
          )}
        </div>
      </div>

      {/* Pagination Footer */}
      {pagination && (
        <div className="p-4 border-t border-slate-800/50 flex items-center justify-between bg-slate-950/20">
          {pagination}
        </div>
      )}
    </div>
  );
}

export { DataTable };
