"use client";

export type ExportCellValue = string | number;

export type ExportColumn = {
  key: string;
  label: string;
};

export type ExportSheet = {
  name: string;
  rows: Array<Record<string, ExportCellValue>>;
};

type PdfExportOptions = {
  title: string;
  fileName: string;
  filtersLabel?: string;
  stats?: Array<{ label: string; value: string }>;
  columns: ExportColumn[];
  rows: Array<Record<string, ExportCellValue>>;
  note?: string;
};

export async function downloadExcelWorkbook(
  filename: string,
  sheets: ExportSheet[],
) {
  const XLSX = await import("xlsx");
  const workbook = XLSX.utils.book_new();

  sheets.forEach((sheet) => {
    const normalizedRows = sheet.rows.length ? sheet.rows : [{}];
    const worksheet = XLSX.utils.json_to_sheet(normalizedRows);
    XLSX.utils.book_append_sheet(workbook, worksheet, normalizeSheetName(sheet.name));
  });

  XLSX.writeFile(workbook, ensureExtension(filename, ".xlsx"), {
    compression: true,
  });
}

export function openPdfReport({
  title,
  fileName,
  filtersLabel,
  stats = [],
  columns,
  rows,
  note,
}: PdfExportOptions) {
  if (typeof window === "undefined") {
    return;
  }

  const printWindow = window.open("", "_blank", "noopener,noreferrer,width=1200,height=900");
  if (!printWindow) {
    throw new Error("تعذر فتح نافذة التصدير. تأكد من السماح بالنوافذ المنبثقة.");
  }

  const generatedAt = new Date().toLocaleString("ar-YE");
  const tableHeaders = columns
    .map(
      (column) =>
        `<th>${escapeHtml(column.label)}</th>`,
    )
    .join("");
  const tableRows = rows.length
    ? rows
        .map(
          (row) =>
            `<tr>${columns
              .map((column) => `<td>${escapeHtml(String(row[column.key] ?? ""))}</td>`)
              .join("")}</tr>`,
        )
        .join("")
    : `<tr><td colspan="${columns.length}" class="empty">لا توجد بيانات مطابقة للتصدير.</td></tr>`;

  const statsHtml = stats.length
    ? `<section class="stats">${stats
        .map(
          (item) => `
            <div class="stat-card">
              <div class="stat-label">${escapeHtml(item.label)}</div>
              <div class="stat-value">${escapeHtml(item.value)}</div>
            </div>
          `,
        )
        .join("")}</section>`
    : "";

  printWindow.document.open();
  printWindow.document.write(`
    <!doctype html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(fileName)}</title>
        <style>
          :root {
            color-scheme: light;
            --ink: #0f172a;
            --muted: #475569;
            --line: #dbe3ee;
            --panel: #f8fafc;
            --accent: #0f766e;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            font-family: "Segoe UI", Tahoma, Arial, sans-serif;
            color: var(--ink);
            background: white;
          }

          .page {
            padding: 32px;
          }

          .header {
            display: flex;
            justify-content: space-between;
            gap: 24px;
            border-bottom: 2px solid var(--line);
            padding-bottom: 20px;
          }

          .brand {
            max-width: 70%;
          }

          .eyebrow {
            color: var(--accent);
            font-size: 12px;
            font-weight: 800;
            margin-bottom: 8px;
          }

          h1 {
            margin: 0;
            font-size: 30px;
            line-height: 1.3;
          }

          .meta {
            font-size: 13px;
            color: var(--muted);
            line-height: 1.9;
            text-align: left;
          }

          .summary {
            margin-top: 20px;
            color: var(--muted);
            font-size: 14px;
            line-height: 1.9;
          }

          .stats {
            margin-top: 24px;
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 12px;
          }

          .stat-card {
            background: var(--panel);
            border: 1px solid var(--line);
            border-radius: 16px;
            padding: 14px 16px;
          }

          .stat-label {
            color: var(--muted);
            font-size: 12px;
            margin-bottom: 8px;
          }

          .stat-value {
            font-weight: 800;
            font-size: 20px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 24px;
          }

          th,
          td {
            border: 1px solid var(--line);
            padding: 12px 10px;
            text-align: right;
            font-size: 13px;
            vertical-align: top;
          }

          th {
            background: var(--panel);
            font-weight: 800;
          }

          .empty {
            text-align: center;
            color: var(--muted);
            padding: 28px 12px;
          }

          .footer {
            margin-top: 24px;
            border-top: 1px solid var(--line);
            padding-top: 16px;
            color: var(--muted);
            font-size: 12px;
            line-height: 1.8;
          }

          @media print {
            body {
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }

            .page {
              padding: 18px;
            }
          }
        </style>
      </head>
      <body>
        <main class="page">
          <header class="header">
            <div class="brand">
              <div class="eyebrow">نظام المؤسسة الإنسانية</div>
              <h1>${escapeHtml(title)}</h1>
              <div class="summary">
                هذا التقرير مولد من النظام اعتمادًا على البيانات الحالية والفلاتر المطبقة.
                ${filtersLabel ? `<br />الفلاتر الحالية: ${escapeHtml(filtersLabel)}` : ""}
              </div>
            </div>
            <div class="meta">
              <div><strong>اسم النظام:</strong> نظام المؤسسة الإنسانية</div>
              <div><strong>تاريخ التوليد:</strong> ${escapeHtml(generatedAt)}</div>
              <div><strong>عدد السجلات:</strong> ${rows.length}</div>
            </div>
          </header>

          ${statsHtml}

          <table>
            <thead>
              <tr>${tableHeaders}</tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>

          <footer class="footer">
            ${escapeHtml(
              note ||
                "هذا التقرير معد للطباعة والأرشفة والإرسال الإداري، ويعكس حالة البيانات وقت التوليد.",
            )}
          </footer>
        </main>
        <script>
          window.onload = () => {
            setTimeout(() => window.print(), 150);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

export function formatExportDate(value: string) {
  return new Date(value).toLocaleDateString("ar-YE");
}

function normalizeSheetName(name: string) {
  return name.slice(0, 31) || "Sheet";
}

function ensureExtension(filename: string, extension: string) {
  return filename.endsWith(extension) ? filename : `${filename}${extension}`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
