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
  // Branding props (all optional, safe fallbacks to hardcoded values)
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
  const approvalType = approvals[0]?.type || "غير محدد";
  const approvedAmount = approvals.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const invoiceLines = buildInvoiceLines({ expenses, services, treatments });
  const totalServices = invoiceLines.reduce((sum, line) => sum + line.total, 0);
  const netInvoice = Math.max(totalServices, Number(summary.spent || 0));
  const remainingAmount = Number(summary.remaining || 0);
  const overrunAmount = Math.max(Number(summary.overrun || 0), remainingAmount < 0 ? Math.abs(remainingAmount) : 0);
  const spendRatio = Math.max(0, Math.min(100, Math.round(Number(summary.spendRatio || 0) * 100)));
  const statusTone =
    remainingAmount > 0 ? "bg-[#0c2444] text-white" : overrunAmount > 0 ? "bg-[#b78a16] text-white" : "bg-[#f3f4f6] text-[#0c2444]";
  const openedAt = formatDate(patientCase.createdAt || undefined);
  const footerUrl = "www.M_GH_AL_ERP humanity-system";
  // Resolved branding (props override hardcoded fallbacks)
  const resolvedOrgName = organizationName || "نظام المؤسسة الإنسانية الطبية";
  const resolvedPhone = contactPhone || "+967 776 778 675";

  return (
    <div className="invoice-preview-shell">
      <style jsx global>{`
        @page {
          size: A4 portrait;
          margin: 12mm;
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
            padding: 0 !important;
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

      <div className="invoice-screen-only mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-2xl border border-[#d4af37]/30 bg-[#0c2444] px-4 py-3 text-sm font-bold text-[#f5e7a8]">
          معاينة فاتورة دعم علاجي قابلة للطباعة والتصدير PDF
        </div>
        {actionSlot ? <div className="invoice-print-actions flex flex-wrap gap-3">{actionSlot}</div> : null}
      </div>

      <article
        ref={ref}
        className={`invoice-print-root relative mx-auto w-full max-w-[210mm] overflow-hidden rounded-[2rem] bg-white text-slate-900 shadow-[0_30px_90px_rgba(15,23,42,0.18)] print:rounded-none print:shadow-none ${className}`}
        {...articleProps}
      >
        <div className="pointer-events-none absolute inset-[10px] rounded-[1.7rem] border-2 border-[#d4af37]/75 print:rounded-none" />
        <CornerDecoration side="top-right" />
        <CornerDecoration side="top-left" />
        <CornerDecoration side="bottom-right" />
        <CornerDecoration side="bottom-left" />

        <div className="relative z-10 p-5 sm:p-7 print:p-4">
          <header className="invoice-avoid-break border-b border-[#d4af37]/55 pb-5">
            <div className="grid gap-5 lg:grid-cols-[0.95fr_1.2fr_0.95fr] lg:items-start">
              <div className="flex items-center gap-4 lg:justify-start">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt={resolvedOrgName}
                    className="h-20 w-20 rounded-full object-contain border-[3px] border-[#d4af37] bg-white p-1"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  />
                ) : (
                  <div className="relative grid h-28 w-28 place-items-center rounded-full border-[3px] border-[#d4af37] bg-[radial-gradient(circle_at_top,#17335f_0%,#0c2444_58%,#071427_100%)] text-center shadow-[0_18px_45px_rgba(12,36,68,0.2)]">
                    <div className="absolute inset-[9px] rounded-full border border-dashed border-[#f1d982]/60" />
                    <div className="relative flex flex-col items-center">
                      <span className="text-4xl font-black tracking-[0.26em] text-[#f8ebaf]">M</span>
                      <span className="mt-1 text-[10px] font-black tracking-[0.34em] text-[#d4af37]">M.GH.AL ERP</span>
                    </div>
                  </div>
                )}
                <div className="space-y-2 text-right">
                  <p className="text-xs font-black tracking-[0.4em] text-[#b78a16]">M.GH.AL ERP</p>
                  <p className="text-sm font-semibold text-[#0c2444]">{resolvedOrgName}</p>
                </div>
              </div>

              <div className="text-center">
                <p className="text-sm font-bold tracking-[0.3em] text-[#b78a16]">الإنسانية تجمعنا</p>
                <h1 className="mt-2 text-3xl font-black text-[#0c2444] sm:text-[2.1rem]">فاتورة دعم علاجي</h1>
                <p className="mt-2 text-sm font-semibold text-slate-600">دعم علاجي | أمل | حياة</p>
              </div>

              <div className="rounded-[1.6rem] border border-[#d4af37]/60 bg-[linear-gradient(135deg,#0c2444_0%,#132f56_100%)] p-4 text-right text-white shadow-[0_16px_35px_rgba(12,36,68,0.2)]">
                <p className="text-xs font-bold tracking-[0.3em] text-[#f5e7a8]">فاعل الخير</p>
                <p className="mt-3 text-lg font-black">عثمان عبدالله العصيمي</p>
                <p className="mt-2 text-sm text-slate-200">+967 773 626 623</p>
              </div>
            </div>
          </header>

          <section className="invoice-avoid-break mt-5 grid gap-3 md:grid-cols-4">
            <InfoRibbonCard label="رقم الفاتورة" value={invoiceNumber} />
            <InfoRibbonCard label="تاريخ الفاتورة" value={invoiceDate || "غير محدد"} />
            <InfoRibbonCard label="رقم الحالة" value={`CASE-${patientCase.id}`} />
            <InfoRibbonCard label="العملة" value={currency} />
          </section>

          <section className="mt-5 grid gap-4 xl:grid-cols-[1.2fr_0.9fr_0.75fr]">
            <InvoicePanel title="بيانات المريض" className="invoice-avoid-break">
              <InvoiceGrid
                rows={[
                  ["اسم المريض", patient.fullName || "غير محدد"],
                  ["رقم الهاتف", patient.phone || "غير محدد"],
                  ["العمر", patient.age ? `${patient.age} سنة` : "غير محدد"],
                  ["المدينة", patient.city || "غير محدد"],
                  ["المستشفى", patientCase.hospital || "غير محدد"],
                  ["الطبيب المعالج", patientCase.doctor || "غير محدد"],
                  ["التشخيص", patientCase.disease?.name || "غير محدد"],
                  ["نوع الحالة", patientCase.caseType || "غير محدد"],
                  ["تاريخ فتح الملف", openedAt],
                  ["الحالة الحالية", patientCase.status || summary.status || "غير محدد"],
                ]}
              />
            </InvoicePanel>

            <InvoicePanel title="بيانات الاعتماد" className="invoice-avoid-break">
              <div className="mb-4 flex items-center justify-center">
                <SpendRatioRing value={spendRatio} />
              </div>
              <InvoiceGrid
                rows={[
                  ["نوع الاعتماد", approvalType],
                  ["المبلغ المعتمد", formatCurrency(approvedAmount || summary.approved || 0)],
                  ["إجمالي المصروف", formatCurrency(summary.spent || 0)],
                  ["المتبقي", formatCurrency(remainingAmount)],
                  ["الفائض", formatCurrency(overrunAmount)],
                  ["نسبة الصرف", `${spendRatio}%`],
                ]}
              />
            </InvoicePanel>

            <InvoicePanel title="ملاحظات الفاتورة" className="invoice-avoid-break">
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                <p>هذه الفاتورة صادرة من نظام الإنسانية تجمعنا.</p>
                <p>تستخدم لأغراض الدعم العلاجي فقط.</p>
                <p>جزاكم الله خيرًا على دعمكم الإنساني.</p>
              </div>
              <div className="mt-5 rounded-[1.4rem] border border-dashed border-[#d4af37]/70 bg-[#fbf7ea] p-4 text-center">
                <p className="text-xs font-bold tracking-[0.24em] text-[#8b6910]">QR اختياري</p>
                <div className="mx-auto mt-3 grid h-24 w-24 place-items-center rounded-2xl border-2 border-dashed border-[#0c2444]/35 bg-white text-[10px] font-bold text-slate-400">
                  {`QR\n${invoiceNumber}`}
                </div>
              </div>
            </InvoicePanel>
          </section>

          <section className="invoice-avoid-break mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-[#0c2444]">تفاصيل الخدمات والمصروفات</h2>
                <p className="mt-1 text-sm text-slate-500">كل البنود المعتمدة من ملف المريض والحالة العلاجية.</p>
              </div>
              <span className="rounded-full border border-[#d4af37]/50 bg-[#fbf7ea] px-4 py-2 text-sm font-black text-[#8b6910]">
                {invoiceLines.length} بند
              </span>
            </div>

            <div className="overflow-x-auto rounded-[1.6rem] border border-[#d6dce8] bg-white">
              <table className="w-full min-w-[720px] border-collapse text-right text-sm">
                <thead className="bg-[linear-gradient(135deg,#0c2444_0%,#15345f_100%)] text-white">
                  <tr>
                    {["م", "البيان", "التصنيف", "الكمية", "سعر الوحدة YER", "الإجمالي YER"].map((head) => (
                      <th key={head} className="px-4 py-3 font-black">
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {invoiceLines.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        لا توجد بنود مالية مسجلة لهذه الحالة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    invoiceLines.map((line, index) => (
                      <tr key={line.id} className={index % 2 === 0 ? "bg-white" : "bg-[#fcfaf3]"}>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 font-bold text-[#0c2444]">{line.index}</td>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 font-bold text-slate-800">{line.statement}</td>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 text-slate-600">{line.category}</td>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 text-slate-700">{formatInteger(line.quantity)}</td>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 text-slate-700">{formatCurrency(line.unitPrice)}</td>
                        <td className="border-t border-[#e2e8f0] px-4 py-3 font-black text-[#0c2444]">{formatCurrency(line.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-5 grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
            <InvoicePanel title="توزيع المصروفات" className="invoice-avoid-break">
              <div className="grid gap-3 sm:grid-cols-2">
                {(distribution.length > 0 ? distribution : summarizeFromLines(invoiceLines)).map((bucket) => (
                  <div key={bucket.category} className="rounded-[1.3rem] border border-[#e2e8f0] bg-[#fcfaf3] px-4 py-4">
                    <p className="text-sm text-slate-500">{translateCategory(bucket.category)}</p>
                    <p className="mt-2 text-lg font-black text-[#0c2444]">{formatCurrency(bucket.total)}</p>
                  </div>
                ))}
              </div>
            </InvoicePanel>

            <div className="grid gap-4">
              <SummaryMetricCard label="إجمالي الخدمات" value={formatCurrency(totalServices)} />
              <SummaryMetricCard label="الخصم" value={formatCurrency(0)} />
              <SummaryMetricCard label="صافي الفاتورة" value={formatCurrency(netInvoice)} />
              <SummaryMetricCard label="المبلغ المعتمد" value={formatCurrency(approvedAmount || summary.approved || 0)} />
              <SummaryMetricCard label="المتبقي" value={formatCurrency(remainingAmount)} accentClass={statusTone} />
            </div>
          </section>

          <section className="mt-5 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <InvoicePanel title="ملاحظات وختم واعتماد" className="invoice-avoid-break">
              <div className="grid gap-4 md:grid-cols-[1fr_0.75fr]">
                <div className="space-y-4">
                  <div className="rounded-[1.4rem] border border-[#e2e8f0] bg-[#fcfaf3] p-4 text-sm leading-7 text-slate-700">
                    <p>المدير: عثمان العصيمي</p>
                    <p>الاسم الكامل: عثمان عبدالله العصيمي</p>
                    <p>الصفة: المدير العام</p>
                    <p>هذه الفاتورة صادرة من نظام M.GH.AL ERP وتستخدم لأغراض الدعم العلاجي فقط.</p>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <SignatureBox title="إعداد" />
                    <SignatureBox title="مراجعة مالية" />
                    <SignatureBox title="اعتماد الجهة المستفيدة" />
                  </div>
                </div>

                <div className="flex flex-col items-center justify-between gap-4">
                  {stampUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={stampUrl}
                      alt="ختم"
                      className="h-40 w-40 object-contain"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : (
                    <SystemSeal />
                  )}
                  {signatureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={signatureUrl}
                      alt="توقيع"
                      className="h-16 w-auto object-contain"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : (
                    <div className="w-full rounded-[1.4rem] border border-[#d4af37]/50 bg-[#0c2444] p-4 text-center text-white">
                      <p className="text-sm font-bold text-[#f5e7a8]">المدير</p>
                      <p className="mt-2 text-lg font-black">عثمان العصيمي</p>
                      <p className="mt-4 text-2xl italic tracking-[0.16em] text-[#f3d978]">Othman Alosaimi</p>
                      <p className="mt-2 text-xs text-slate-300">عثمان عبدالله العصيمي</p>
                    </div>
                  )}
                </div>
              </div>
            </InvoicePanel>
          </section>

          <footer className="invoice-avoid-break mt-5 overflow-hidden rounded-[1.7rem] bg-[linear-gradient(135deg,#071427_0%,#0c2444_52%,#15345f_100%)] text-white">
            <div className="grid gap-3 px-5 py-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
              <FooterCell value={resolvedPhone} />
              <FooterCell value="m.gh.alaosimi@gmail.com" />
              <FooterCell value={footerUrl} />
              <FooterCell value={`${resolvedOrgName} M.GH.AL ERP`} />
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
    const name = service.customName || service.service?.name || "خدمة طبية";
    pushLine({
      id: `service-${service.id}`,
      statement: name,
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
      const unitPrice = item.unitPrice !== undefined && item.unitPrice !== null ? Number(item.unitPrice) : quantity > 0 ? total / quantity : total;

      pushLine({
        id: `treatment-${treatment.id}-${item.id}`,
        statement: item.medicationName || item.medicineName || item.medicine || treatment.diagnosis || "دواء علاجي",
        category: "أدوية",
        quantity,
        unitPrice,
        total,
      });
    });
  });

  return lines;
}

function CornerDecoration({ side }: { side: "top-right" | "top-left" | "bottom-right" | "bottom-left" }) {
  const position =
    side === "top-right"
      ? "right-4 top-4"
      : side === "top-left"
        ? "left-4 top-4"
        : side === "bottom-right"
          ? "bottom-4 right-4"
          : "bottom-4 left-4";

  return (
    <div className={`pointer-events-none absolute ${position} z-0 h-16 w-16 rounded-full border border-[#d4af37]/40`}>
      <div className="absolute inset-2 rounded-full border border-dashed border-[#0c2444]/20" />
    </div>
  );
}

function InfoRibbonCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.3rem] border border-[#d4af37]/45 bg-[#fbf7ea] px-4 py-3">
      <p className="text-xs font-bold tracking-[0.2em] text-[#8b6910]">{label}</p>
      <p className="mt-2 text-sm font-black text-[#0c2444]">{value}</p>
    </div>
  );
}

function InvoicePanel({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[1.6rem] border border-[#e2e8f0] bg-white p-4 shadow-[0_12px_28px_rgba(15,23,42,0.05)] ${className}`}>
      <div className="mb-4 flex items-center gap-3">
        <span className="h-8 w-1 rounded-full bg-[#d4af37]" />
        <h2 className="text-lg font-black text-[#0c2444]">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function InvoiceGrid({ rows }: { rows: Array<[string, string]> }) {
  return (
    <div className="space-y-2.5">
      {rows.map(([label, value], index) => (
        <div key={`${label}-${index}`} className="grid grid-cols-[0.95fr_1.05fr] gap-3 rounded-[1.2rem] border border-[#edf2f7] bg-[#fafbfd] px-4 py-3">
          <span className="text-sm text-slate-500">{label}</span>
          <span className="text-sm font-black text-[#0c2444]">{value}</span>
        </div>
      ))}
    </div>
  );
}

function SpendRatioRing({ value }: { value: number }) {
  const angle = Math.max(0, Math.min(100, value)) * 3.6;

  return (
    <div
      className="relative grid h-28 w-28 place-items-center rounded-full"
      style={{
        background: `conic-gradient(#d4af37 0deg ${angle}deg, #0c2444 ${angle}deg 360deg)`,
      }}
    >
      <div className="grid h-[84px] w-[84px] place-items-center rounded-full bg-white text-center shadow-inner">
        <div>
          <p className="text-2xl font-black text-[#0c2444]">{value}%</p>
          <p className="text-[11px] font-bold text-slate-500">نسبة الصرف</p>
        </div>
      </div>
    </div>
  );
}

function SummaryMetricCard({
  label,
  value,
  accentClass = "bg-[#fbf7ea] text-[#0c2444]",
}: {
  label: string;
  value: string;
  accentClass?: string;
}) {
  return (
    <div className={`rounded-[1.4rem] border border-[#d4af37]/35 px-4 py-4 shadow-[0_10px_26px_rgba(15,23,42,0.05)] ${accentClass}`}>
      <p className="text-sm font-bold opacity-80">{label}</p>
      <p className="mt-2 text-xl font-black">{value}</p>
    </div>
  );
}

function SignatureBox({ title }: { title: string }) {
  return (
    <div className="rounded-[1.3rem] border border-[#e2e8f0] bg-[#fafbfd] px-4 py-4">
      <p className="text-sm font-bold text-slate-500">{title}</p>
      <div className="mt-8 border-t border-dashed border-slate-300 pt-3 text-xs text-slate-400">الاسم والتوقيع</div>
    </div>
  );
}

function SystemSeal() {
  return (
    <div className="grid h-40 w-40 place-items-center rounded-full border-[4px] border-[#d4af37] bg-white text-center shadow-[0_14px_35px_rgba(15,23,42,0.08)]">
      <div className="grid h-[128px] w-[128px] place-items-center rounded-full border border-dashed border-[#0c2444]/35 px-4">
        <div>
          <p className="text-[11px] font-black tracking-[0.18em] text-[#b78a16]">الإنسانية تجمعنا</p>
          <p className="mt-2 text-sm font-black text-[#0c2444]">M.GH.AL ERP</p>
          <p className="mt-2 text-[11px] leading-5 text-slate-600">نظام إدارة العمل الإنساني</p>
        </div>
      </div>
    </div>
  );
}

function FooterCell({ value }: { value: string }) {
  return <p className="text-center text-xs font-semibold text-slate-100">{value}</p>;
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
  if (normalized.includes("other")) return "أخرى";
  if (normalized.includes("lab")) return "فحوصات";
  if (normalized.includes("radio")) return "أشعة";
  if (normalized.includes("medic")) return "أدوية";
  if (normalized.includes("surg")) return "عمليات";
  if (normalized.includes("emer")) return "طوارئ";
  if (normalized.includes("admin")) return "إداري";
  if (normalized.includes("compan")) return "مرافق";
  if (normalized.includes("trans")) return "نقل";
  if (normalized.includes("other")) return "أخرى";
  return "خدمات طبية";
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
    month: "long",
    day: "numeric",
  });
}
