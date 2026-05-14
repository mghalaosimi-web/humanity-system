"use client";

import { ReactNode } from "react";

export interface ColumnDef {
  key: string;
  label: string;
  align?: "right" | "left" | "center";
}

interface DataTableProps {
  columns: ColumnDef[];
  children: ReactNode;
  minWidth?: string;
}

export default function DataTable({ columns, children, minWidth = "1000px" }: DataTableProps) {
  return (
    <div className="table-shell hidden overflow-x-auto overscroll-x-contain lg:block">
      <table className="w-full text-right" style={{ minWidth }}>
        <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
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
    </div>
  );
}
