import { forwardRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";

type InvoiceApproval = {
  id: number;
  type: string;
  amount: number;
};

type InvoiceExpense = {
  id: number;
  category: string;
  description?: string | null;
  quantity: number;
  total: number;
  amount?: number;
  service?: { name: string } | null;
};

type InvoiceDistribution = Array<{
  category: string;
  total: number;
}>;

type InvoiceTreatment = {
  id: number;
  createdAt?: string;
  diagnosis?: string | null;
  notes?: string | null;
  items?: Array<{
    id: number;
    medicine?: string | null;
    medicationName?: string | null;
    medicineName?: string | null;
    quantity?: number | null;
    unitPrice?: number | null;
    total?: number | null;
  }>;
};

type InvoiceService = {
  id: number;
  customName?: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  service?: {
    name?: string | null;
    category?: string | null;
  } | null;
};

type InvoicePatient = {
  id: number;
  fullName: string;
  phone?: string | null;
  age?: number | null;
  city?: string | null;
};

type InvoiceCase = {
  id: number;
  caseType: string;
  hospital?: string | null;
  doctor?: string | null;
  status: string;
  createdAt?: string | null;
  disease?: { name?: string | null } | null;
};

type InvoiceSummary = {
  approved: number;
  spent: number;
  remaining: number;
  overrun?: number;
  status: string;
  spendRatio: number;
};

type InvoiceLine = {
  id: string;
  index: number;
  statement: string;
  category: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

const TreatmentInvoice = forwardRef<HTMLElement, {
  patient: InvoicePatient;
  patientCase: InvoiceCase;
  approvals: InvoiceApproval[];
  expenses: InvoiceExpense[];
  services?: InvoiceService[];
  treatments: InvoiceTreatment[];
  distribution: InvoiceDistribution;
  summary: InvoiceSummary;
  invoiceNumber: string;
  invoiceDate: string;
  currency?: string;
  actionSlot?: ReactNode;
  organizationName?: string;
  logoUrl?: string;
  stampUrl?: string;
  signatureUrl?: string;
  contactPhone?: string;
} & HTMLAttributes<HTMLElement>>(function TreatmentInvoice({
  patient,
  patientCase,
  approvals,
  expenses,
  services = [],
  treatments,
  distribution,
  summary,
  invoiceNumber,
  invoiceDate,
  currency = "YER",
  actionSlot,
  organizationName,
  logoUrl,
  stampUrl,
  signatureUrl,
  contactPhone,
  className = "",
  ...articleProps
}, ref) {
  const approvalType = approvals[0]?.type || "اعتماد علاجي";
  const approvedAmount = approvals.reduce((sum, item) => sum + Number(item.amount || 0), 0) || Number(summary.approved || 0);
  const spentAmount = Number(summary.spent || 0);
  const remainingAmount = Number(summary.remaining || 0);
  const overrunAmount = Math.max(Number(summary.overrun || 0), remainingAmount < 0 ? Math.abs(remainingAmount) : 0);
  const invoiceLines = buildInvoiceLines({ expenses, services, treatments });
  const compactDistribution = (distribution.length ? distribution : summarizeFromLines(invoiceLines)).slice(0, 4);
  const resolvedOrgName = organizationName || "الإنسانية تجمعنا";
  const resolvedPhone = contactPhone || "+967 776 778 675";
  const caseOpenedAt = formatDate(patientCase.createdAt || undefined);

  return (
    <div className="invoice-preview-shell">
      <style jsx global>{`
        @page {
          size: A4 portrait;
          margin: 8mm;
        }

        @media print {
          html,
          body {
            background: #ffffff !important;
            direction: rtl !important;
          }

          body * {
            visibility: hidden !important;
          }

          .invoice-print-root,
          .invoice-print-root * {
            visibility: visible !important;
          }

          .invoice-print-root {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
          }

          .invoice-screen-only,
          .invoice-print-actions,
          aside,
          header,
          nav {
            display: none !important;
          }

          .invoice-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="invoice-screen-only mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-2xl border border-[#d4af37]/25 bg-[#0b1d34] px-4 py-2 text-sm font-bold text-[#f5e7a8]">
          معاينة فاتورة علاجية مختصرة للطباعة
        </div>
        {actionSlot ? <div className="invoice-print-actions flex flex-wrap gap-3">{actionSlot}</div> : null}
      </div>

      <article
        ref={ref}
        className={`invoice-print-root relative mx-auto w-full max-w-[210mm] overflow-hidden rounded-[1.6rem] bg-white text-slate-900 shadow-[0_30px_90px_rgba(15,23,42,0.16)] print:rounded-none print:shadow-none ${className}`}
        {...articleProps}
      >
        <div className="border-b border-[#d9e2ec] px-5 py-4 print:px-4 print:py-3">
          <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <div className="flex items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={resolvedOrgName}
                  className="h-12 w-12 rounded-2xl object-contain border border-[#d4af37]/45 bg-white p-1"
                />
              ) : (
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(135deg,#0c2444,#15345f)] text-sm font-black text-[#f8ebaf]">
                  MG
                </div>
              )}
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#b78a16]">M.GH.AL ERP</p>
                <h1 className="text-base font-black text-[#0c2444]">{resolvedOrgName}</h1>
                <p className="text-[11px] text-slate-500">فاتورة دعم علاجي</p>
              </div>
            </div>

            <div className="text-center sm:text-right">
              <p className="text-lg font-black text-[#0c2444]">فاتورة علاج</p>
              <p className="text-xs text-slate-500">مرجع مختصر للحالة والخدمات المصروفة</p>
            </div>

            <div className="rounded-2xl border border-[#d4af37]/35 bg-[#f8f5e7] px-3 py-2 text-right text-xs font-bold text-[#7c5f12]">
              <p>رقم الفاتورة: {invoiceNumber}</p>
              <p className="mt-1">التاريخ: {invoiceDate || "غير محدد"}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 px-5 py-4 print:px-4 print:py-3">
          <section className="invoice-avoid-break grid gap-2 sm:grid-cols-4">
            <MetricChip label="المعتمد" value={formatCurrency(approvedAmount)} />
            <MetricChip label="المصروف" value={formatCurrency(spentAmount)} />
            <MetricChip label="المتبقي" value={formatCurrency(remainingAmount)} tone={remainingAmount < 0 ? "warning" : "default"} />
            <MetricChip label="الحالة" value={patientCase.status || summary.status || "غير محدد"} />
          </section>

          <section className="invoice-avoid-break grid gap-3 md:grid-cols-[1.1fr_0.9fr]">
            <CompactPanel title="بيانات المستفيد">
              <CompactGrid
                rows={[
                  ["الاسم", patient.fullName || "غير محدد"],
                  ["الهاتف", patient.phone || "غير محدد"],
                  ["العمر", patient.age ? `${patient.age} سنة` : "غير محدد"],
                  ["المدينة", patient.city || "غير محدد"],
                  ["المستشفى", patientCase.hospital || "غير محدد"],
                  ["الطبيب", patientCase.doctor || "غير محدد"],
                ]}
              />
            </CompactPanel>

            <CompactPanel title="بيانات الحالة">
              <CompactGrid
                rows={[
                  ["رقم الحالة", `CASE-${patientCase.id}`],
                  ["نوع الحالة", patientCase.caseType || "غير محدد"],
                  ["التشخيص", patientCase.disease?.name || "غير محدد"],
                  ["فتح الملف", caseOpenedAt],
                  ["نوع الاعتماد", approvalType],
                  ["العملة", currency],
                ]}
              />
            </CompactPanel>
          </section>

          <section className="invoice-avoid-break">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-sm font-black text-[#0c2444]">البيان المالي المختصر</h2>
              <span className="rounded-full border border-[#d4af37]/35 bg-[#f8f5e7] px-3 py-1 text-[11px] font-black text-[#7c5f12]">
                {invoiceLines.length} بند
              </span>
            </div>
            <div className="overflow-hidden rounded-[1.2rem] border border-[#d9e2ec]">
              <table className="w-full border-collapse text-right text-xs">
                <thead className="bg-[#0c2444] text-white">
                  <tr>
                    <th className="px-2 py-2 font-black">م</th>
                    <th className="px-2 py-2 font-black">البيان</th>
                    <th className="px-2 py-2 font-black">النوع</th>
                    <th className="px-2 py-2 font-black">الكمية</th>
                    <th className="px-2 py-2 font-black">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceLines.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                        لا توجد بنود مالية مسجلة لهذه الحالة.
                      </td>
                    </tr>
                  ) : (
                    invoiceLines.map((line, index) => (
                      <tr key={line.id} className={index % 2 === 0 ? "bg-white" : "bg-[#fafbfc]"}>
                        <td className="border-t border-[#e2e8f0] px-2 py-2 font-bold text-[#0c2444]">{line.index}</td>
                        <td className="border-t border-[#e2e8f0] px-2 py-2 font-semibold text-slate-800">{line.statement}</td>
                        <td className="border-t border-[#e2e8f0] px-2 py-2 text-slate-600">{line.category}</td>
                        <td className="border-t border-[#e2e8f0] px-2 py-2 text-slate-700">{formatInteger(line.quantity)}</td>
                        <td className="border-t border-[#e2e8f0] px-2 py-2 font-black text-[#0c2444]">{formatCurrency(line.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="invoice-avoid-break grid gap-3 md:grid-cols-[1fr_auto]">
            <CompactPanel title="توزيع مختصر">
              <div className="grid gap-2 sm:grid-cols-2">
                {compactDistribution.map((bucket) => (
                  <div key={bucket.category} className="rounded-xl border border-[#e2e8f0] bg-[#fafbfc] px-3 py-2">
                    <p className="text-[11px] text-slate-500">{translateCategory(bucket.category)}</p>
                    <p className="mt-1 text-sm font-black text-[#0c2444]">{formatCurrency(bucket.total)}</p>
                  </div>
                ))}
                {!compactDistribution.length ? (
                  <div className="rounded-xl border border-dashed border-[#d9e2ec] px-3 py-2 text-xs text-slate-500">
                    لا يوجد توزيع إضافي.
                  </div>
                ) : null}
              </div>
            </CompactPanel>

            <div className="grid min-w-[11rem] gap-2">
              <TotalCard label="الإجمالي" value={formatCurrency(spentAmount)} />
              <TotalCard label="فائض الصرف" value={formatCurrency(overrunAmount)} tone={overrunAmount > 0 ? "warning" : "default"} />
            </div>
          </section>

          <footer className="invoice-avoid-break grid gap-3 border-t border-[#d9e2ec] pt-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="text-xs leading-6 text-slate-600">
              <p>هذه الفاتورة صادرة من نظام المؤسسة لأغراض الدعم العلاجي فقط.</p>
              <p>هاتف التواصل: {resolvedPhone}</p>
            </div>

            <div className="flex items-end gap-3">
              <div className="text-center text-[11px] text-slate-500">
                {signatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={signatureUrl} alt="توقيع" className="mx-auto h-10 w-auto object-contain" />
                ) : (
                  <div className="min-w-[5.5rem] border-t border-dashed border-slate-400 pt-2">التوقيع</div>
                )}
              </div>
              <div className="text-center text-[11px] text-slate-500">
                {stampUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={stampUrl} alt="ختم" className="mx-auto h-14 w-14 object-contain" />
                ) : (
                  <div className="grid h-14 w-14 place-items-center rounded-full border-2 border-[#d4af37] text-[10px] font-black text-[#7c5f12]">
                    ختم
                  </div>
                )}
              </div>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
});

export default TreatmentInvoice;

function buildInvoiceLines({
  expenses,
  services,
  treatments,
}: {
  expenses: InvoiceExpense[];
  services: InvoiceService[];
  treatments: InvoiceTreatment[];
}) {
  const keys = new Set<string>();
  const lines: InvoiceLine[] = [];

  const pushLine = (line: Omit<InvoiceLine, "index">) => {
    const key = `${line.statement}-${line.category}-${line.quantity}-${line.total}`;
    if (keys.has(key)) {
      return;
    }

    keys.add(key);
    lines.push({
      ...line,
      index: lines.length + 1,
    });
  };

  expenses.forEach((expense) => {
    const total = Number(expense.total || 0);
    const quantity = Number(expense.quantity || 1) || 1;
    const unitPrice =
      expense.amount !== undefined && expense.amount !== null
        ? Number(expense.amount)
        : quantity > 0
          ? total / quantity
          : total;

    pushLine({
      id: `expense-${expense.id}`,
      statement: expense.service?.name || expense.description || "مصروف علاجي",
      category: translateCategory(expense.category),
      quantity,
      unitPrice,
      total,
    });
  });

  services.forEach((service) => {
    pushLine({
      id: `service-${service.id}`,
      statement: service.customName || service.service?.name || "خدمة طبية",
      category: translateCategory(service.service?.category || "Medical"),
      quantity: Number(service.quantity || 1) || 1,
      unitPrice: Number(service.unitPrice || 0),
      total: Number(service.total || 0),
    });
  });

  treatments.forEach((treatment) => {
    (treatment.items ?? []).forEach((item) => {
      const quantity = Number(item.quantity || 1) || 1;
      const total = Number(item.total || 0);
      const unitPrice =
        item.unitPrice !== undefined && item.unitPrice !== null
          ? Number(item.unitPrice)
          : quantity > 0
            ? total / quantity
            : total;

      pushLine({
        id: `treatment-${treatment.id}-${item.id}`,
        statement:
          item.medicationName ||
          item.medicineName ||
          item.medicine ||
          treatment.diagnosis ||
          "دواء علاجي",
        category: "أدوية",
        quantity,
        unitPrice,
        total,
      });
    });
  });

  return lines;
}

function CompactPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[1.2rem] border border-[#d9e2ec] bg-[#fcfdff] p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="h-5 w-1 rounded-full bg-[#d4af37]" />
        <h2 className="text-sm font-black text-[#0c2444]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function CompactGrid({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="rounded-xl border border-[#e5ebf1] bg-white px-3 py-2">
          <p className="text-[11px] text-slate-500">{label}</p>
          <p className="mt-1 text-xs font-black text-[#0c2444]">{value}</p>
        </div>
      ))}
    </div>
  );
}

function MetricChip({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 ${
        tone === "warning"
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-[#d9e2ec] bg-[#fcfdff] text-[#0c2444]"
      }`}
    >
      <p className="text-[11px] font-bold opacity-75">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function TotalCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div
      className={`rounded-xl border px-3 py-3 ${
        tone === "warning"
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-[#d9e2ec] bg-[#0c2444] text-white"
      }`}
    >
      <p className="text-[11px] font-bold opacity-75">{label}</p>
      <p className="mt-1 text-base font-black">{value}</p>
    </div>
  );
}

function summarizeFromLines(lines: InvoiceLine[]) {
  const buckets = new Map<string, number>();

  lines.forEach((line) => {
    buckets.set(line.category, (buckets.get(line.category) || 0) + Number(line.total || 0));
  });

  return Array.from(buckets.entries()).map(([category, total]) => ({
    category,
    total,
  }));
}

function translateCategory(category: string) {
  const normalized = String(category || "").trim().toLowerCase();
  if (normalized.includes("فحوص")) return "فحوصات";
  if (normalized.includes("أشعة")) return "أشعة";
  if (normalized.includes("أدوية")) return "أدوية";
  if (normalized.includes("خدمات")) return "خدمات طبية";
  if (normalized.includes("عمليات")) return "عمليات";
  if (normalized.includes("طوار")) return "طوارئ";
  if (normalized.includes("إدار")) return "إداري";
  if (normalized.includes("مراف")) return "مرافق";
  if (normalized.includes("نقل")) return "نقل";
  if (normalized.includes("lab")) return "فحوصات";
  if (normalized.includes("radio")) return "أشعة";
  if (normalized.includes("medic")) return "أدوية";
  if (normalized.includes("surg")) return "عمليات";
  if (normalized.includes("emer")) return "طوارئ";
  if (normalized.includes("admin")) return "إداري";
  if (normalized.includes("compan")) return "مرافق";
  if (normalized.includes("trans")) return "نقل";
  if (normalized.includes("other")) return "أخرى";
  return category || "خدمات طبية";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatInteger(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatDate(value?: string) {
  if (!value) {
    return "غير محدد";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "غير محدد";
  }

  return parsed.toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
