import type { ReactNode } from "react";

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
  items?: Array<{
    id: number;
    medicine?: string | null;
    medicationName?: string | null;
    medicineName?: string | null;
    quantity?: number | null;
    total?: number | null;
  }>;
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

export default function TreatmentInvoice({
  patient,
  patientCase,
  approvals,
  expenses,
  treatments,
  distribution,
  summary,
  invoiceNumber,
  invoiceDate,
  currency = "YER",
  actionSlot,
}: {
  patient: InvoicePatient;
  patientCase: InvoiceCase;
  approvals: InvoiceApproval[];
  expenses: InvoiceExpense[];
  treatments: InvoiceTreatment[];
  distribution: InvoiceDistribution;
  summary: InvoiceSummary;
  invoiceNumber: string;
  invoiceDate: string;
  currency?: string;
  actionSlot?: ReactNode;
}) {
  const lines = buildInvoiceLines(expenses);
  const totalServices = lines.reduce((sum, item) => sum + item.total, 0);
  const approvedAmount = approvals.reduce((sum, item) => sum + (item.amount || 0), 0);
  const totalDispensedTreatments = treatments.reduce(
    (sum, treatment) =>
      sum +
      (treatment.items ?? []).reduce((inner, item) => inner + Number(item.total || 0), 0),
    0,
  );

  return (
    <div className="invoice-preview-shell">
      <style jsx global>{`
        @media print {
          html,
          body {
            background: #ffffff !important;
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
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }

          .invoice-print-actions,
          .invoice-screen-only,
          aside,
          header,
          nav {
            display: none !important;
          }

          @page {
            size: A4;
            margin: 12mm;
          }
        }
      `}</style>

      <div className="invoice-screen-only mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-2xl border border-[#d4af37]/25 bg-[#0b1d35] px-4 py-3 text-sm text-[#f4e7b2]">
          معاينة فاتورة دعم علاجي قابلة للطباعة
        </div>
        {actionSlot ? <div className="invoice-print-actions flex flex-wrap gap-3">{actionSlot}</div> : null}
      </div>

      <article className="invoice-print-root mx-auto w-full max-w-[210mm] rounded-[2rem] bg-white p-6 text-slate-900 shadow-[0_24px_70px_rgba(15,23,42,0.18)] print:rounded-none print:shadow-none">
        <header className="border-b-2 border-[#0c2444] pb-5">
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid h-20 w-20 place-items-center rounded-[1.6rem] border-2 border-[#d4af37] bg-[#0c2444] text-center text-xs font-black tracking-[0.18em] text-[#f4e7b2]">
                M.GH.AL
                <br />
                ERP
              </div>
              <div className="space-y-2">
                <p className="text-sm font-black tracking-[0.25em] text-[#b78a16]">M.GH.AL ERP</p>
                <h1 className="text-3xl font-black text-[#0c2444]">نظام المؤسسة الإنسانية الطبية</h1>
                <p className="text-lg font-bold text-[#0c2444]">فاتورة دعم علاجي</p>
                <p className="text-sm text-slate-600">فاعل الخير / مدير النظام: عثمان عبدالله أحمد العصيمي</p>
              </div>
            </div>

            <div className="grid gap-2 rounded-[1.5rem] border border-[#d4af37]/55 bg-[#fbf7ea] p-4 text-sm">
              <InvoiceMeta label="رقم الفاتورة" value={invoiceNumber} />
              <InvoiceMeta label="تاريخ الفاتورة" value={invoiceDate} />
              <InvoiceMeta label="العملة" value={currency} />
              <InvoiceMeta label="رقم الحالة" value={`CASE-${patientCase.id}`} />
            </div>
          </div>
        </header>

        <section className="mt-6 grid gap-5 md:grid-cols-2">
          <InvoicePanel title="بيانات المريض">
            <InvoiceGrid
              rows={[
                ["اسم المريض", patient.fullName],
                ["الهاتف", patient.phone || "-"],
                ["العمر", patient.age ? `${patient.age} سنة` : "-"],
                ["المدينة", patient.city || "-"],
                ["التشخيص", patientCase.disease?.name || patientCase.caseType || "-"],
                ["المستشفى", patientCase.hospital || "-"],
                ["الطبيب", patientCase.doctor || "-"],
                ["نوع الحالة", patientCase.caseType || "-"],
                ["الحالة المالية", summary.status],
              ]}
            />
          </InvoicePanel>

          <InvoicePanel title="بيانات الاعتماد">
            <InvoiceGrid
              rows={[
                ["نوع الاعتماد", approvals[0]?.type || "بدون اعتماد"],
                ["المبلغ المعتمد", formatCurrency(approvedAmount)],
                ["إجمالي المصروف", formatCurrency(summary.spent)],
                ["المتبقي", formatCurrency(summary.remaining)],
                ["الفائض", formatCurrency(summary.overrun || 0)],
                ["نسبة الصرف", `${Math.max(0, Math.min(100, Math.round(summary.spendRatio * 100)))}%`],
              ]}
            />
          </InvoicePanel>
        </section>

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-black text-[#0c2444]">جدول الخدمات والمصروفات</h2>
            <span className="rounded-full border border-[#d4af37]/50 bg-[#fbf7ea] px-4 py-1 text-sm font-bold text-[#7d5f10]">
              {lines.length} بند
            </span>
          </div>

          <div className="overflow-hidden rounded-[1.5rem] border border-slate-200">
            <table className="w-full border-collapse text-right text-sm">
              <thead className="bg-[#0c2444] text-white">
                <tr>
                  {["م", "البيان", "التصنيف", "الكمية", "السعر", "الإجمالي"].map((head) => (
                    <th key={head} className="px-4 py-3 font-black">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={line.id} className={index % 2 === 0 ? "bg-white" : "bg-[#faf7ef]"}>
                    <td className="border-t border-slate-200 px-4 py-3">{line.index}</td>
                    <td className="border-t border-slate-200 px-4 py-3 font-bold">{line.statement}</td>
                    <td className="border-t border-slate-200 px-4 py-3">{line.category}</td>
                    <td className="border-t border-slate-200 px-4 py-3">{line.quantity}</td>
                    <td className="border-t border-slate-200 px-4 py-3">{formatCurrency(line.unitPrice)}</td>
                    <td className="border-t border-slate-200 px-4 py-3 font-black text-[#0c2444]">{formatCurrency(line.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-6 grid gap-5 md:grid-cols-[1.15fr_0.85fr]">
          <InvoicePanel title="توزيع المصروفات">
            <div className="grid gap-3 sm:grid-cols-2">
              {distribution.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
                  لا يوجد توزيع مصروفات مسجل حتى الآن.
                </div>
              ) : (
                distribution.map((bucket) => (
                  <div key={bucket.category} className="rounded-2xl border border-slate-200 bg-[#faf7ef] px-4 py-4">
                    <p className="text-sm text-slate-500">{translateCategory(bucket.category)}</p>
                    <p className="mt-2 text-lg font-black text-[#0c2444]">{formatCurrency(bucket.total)}</p>
                  </div>
                ))
              )}
            </div>
          </InvoicePanel>

          <InvoicePanel title="ملخص الفاتورة">
            <InvoiceGrid
              rows={[
                ["إجمالي الخدمات", formatCurrency(totalServices)],
                ["الخصم", formatCurrency(0)],
                ["صافي الفاتورة", formatCurrency(totalServices)],
                ["المبلغ المعتمد", formatCurrency(approvedAmount)],
                ["المتبقي", formatCurrency(summary.remaining)],
                ["إجمالي العلاجات المصروفة", formatCurrency(totalDispensedTreatments)],
              ]}
              emphasizeLast
            />
          </InvoicePanel>
        </section>

        <section className="mt-6 grid gap-5 md:grid-cols-[1fr_0.45fr]">
          <InvoicePanel title="ملاحظات">
            <ul className="space-y-2 text-sm leading-7 text-slate-700">
              <li>هذه الفاتورة صادرة من نظام M.GH.AL ERP.</li>
              <li>تستخدم لأغراض الدعم العلاجي فقط.</li>
              <li>جزاكم الله خيرًا على دعمكم الإنساني.</li>
            </ul>
          </InvoicePanel>

          <InvoicePanel title="رمز التحقق">
            <div className="rounded-2xl border border-dashed border-[#d4af37] bg-[#fbf7ea] px-4 py-6 text-center text-sm text-slate-600">
              <p className="font-black text-[#0c2444]">QR اختياري</p>
              <p className="mt-2">رقم الفاتورة:</p>
              <p className="mt-1 font-bold">{invoiceNumber}</p>
            </div>
          </InvoicePanel>
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <SignatureBox title="إعداد" />
          <SignatureBox title="مراجعة مالية" />
          <SignatureBox title="اعتماد الجهة المستفيدة" />
        </section>
      </article>
    </div>
  );
}

function buildInvoiceLines(expenses: InvoiceExpense[]): InvoiceLine[] {
  return expenses.map((expense, index) => {
    const total = Number(expense.total || 0);
    const quantity = Number(expense.quantity || 1);
    const unitPrice =
      expense.amount !== undefined && expense.amount !== null
        ? Number(expense.amount)
        : quantity > 0
          ? total / quantity
          : total;

    return {
      id: String(expense.id),
      index: index + 1,
      statement: expense.service?.name || expense.description || "بند علاجي",
      category: translateCategory(expense.category),
      quantity,
      unitPrice,
      total,
    };
  });
}

function InvoicePanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-slate-200 bg-white p-4">
      <h2 className="mb-4 text-lg font-black text-[#0c2444]">{title}</h2>
      {children}
    </section>
  );
}

function InvoiceMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-600">{label}</span>
      <span className="font-black text-[#0c2444]">{value}</span>
    </div>
  );
}

function InvoiceGrid({
  rows,
  emphasizeLast = false,
}: {
  rows: Array<[string, string]>;
  emphasizeLast?: boolean;
}) {
  return (
    <div className="space-y-2">
      {rows.map(([label, value], index) => (
        <div
          key={`${label}-${index}`}
          className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 ${
            emphasizeLast && index === rows.length - 1
              ? "border-[#d4af37] bg-[#fbf7ea]"
              : "border-slate-200 bg-[#fafbfd]"
          }`}
        >
          <span className="text-sm text-slate-600">{label}</span>
          <span className="text-sm font-black text-[#0c2444]">{value}</span>
        </div>
      ))}
    </div>
  );
}

function SignatureBox({ title }: { title: string }) {
  return (
    <div className="rounded-[1.4rem] border border-slate-200 bg-[#fafbfd] px-4 py-5">
      <p className="text-sm font-bold text-slate-500">{title}</p>
      <div className="mt-8 border-t border-dashed border-slate-300 pt-3 text-sm text-slate-400">الاسم والتوقيع</div>
    </div>
  );
}

function translateCategory(category: string) {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes("lab")) return "الفحوصات";
  if (normalized.includes("radio")) return "الأشعة";
  if (normalized.includes("medic")) return "الأدوية";
  if (normalized.includes("surg")) return "العمليات";
  if (normalized.includes("emer")) return "الطوارئ";
  if (normalized.includes("admin")) return "الإداري";
  if (normalized.includes("compan")) return "المرافق";
  if (normalized.includes("trans")) return "النقل";
  return "الخدمات الطبية";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}
