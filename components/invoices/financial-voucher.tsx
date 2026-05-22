import { forwardRef } from "react";
import type { HTMLAttributes } from "react";

export type VoucherTransaction = {
  id: number;
  transactionType: string; // "DEBIT" or "CREDIT"
  amount: number;
  date: string | Date;
  notes: string;
  account: {
    code: string;
    name: string;
  };
  costCenter?: {
    code: string;
    name: string;
  } | null;
  patientName?: string | null;
  entityType?: string | null;
  entityId?: number | null;
  createdBy?: {
    name?: string | null;
    username?: string | null;
  } | null;
};

// ── Arabic Number to Words Helper ─────────────────────────────────────────────
export function numberToArabicWords(num: number): string {
  const integerPart = Math.floor(Math.abs(num));
  if (integerPart === 0) return "صفر";

  const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"];
  const teens = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
  const tens = ["", "عشرة", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
  const hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];

  const processGroup = (n: number): string => {
    let result = "";
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const o = n % 10;

    if (h > 0) {
      result += hundreds[h];
    }

    if (t > 0 || o > 0) {
      if (result) result += " و ";
      if (t === 1) {
        result += teens[o];
      } else {
        if (o > 0) {
          result += ones[o];
          if (t > 0) result += " و ";
        }
        if (t > 0) {
          result += tens[t];
        }
      }
    }
    return result;
  };

  let words = "";
  const billion = Math.floor(integerPart / 1000000000);
  const million = Math.floor((integerPart % 1000000000) / 1000000);
  const thousand = Math.floor((integerPart % 1000000) / 1000);
  const remainder = integerPart % 1000;

  if (billion > 0) {
    words += (billion === 1 ? "مليار" : billion === 2 ? "ملياران" : processGroup(billion) + " مليارات");
  }
  if (million > 0) {
    if (words) words += " و ";
    words += (million === 1 ? "مليون" : million === 2 ? "مليونان" : processGroup(million) + " ملايين");
  }
  if (thousand > 0) {
    if (words) words += " و ";
    words += (thousand === 1 ? "ألف" : thousand === 2 ? "ألفان" : thousand >= 3 && thousand <= 10 ? processGroup(thousand) + " آلاف" : processGroup(thousand) + " ألف");
  }
  if (remainder > 0) {
    if (words) words += " و ";
    words += processGroup(remainder);
  }

  return words.trim();
}

interface FinancialVoucherProps extends HTMLAttributes<HTMLElement> {
  transaction: VoucherTransaction;
  invoiceNumber?: string;
  currency?: string;
  organizationName?: string;
  logoUrl?: string;
  stampUrl?: string;
  signatureUrl?: string;
  contactPhone?: string;
  onClose?: () => void;
}

const FinancialVoucher = forwardRef<HTMLElement, FinancialVoucherProps>(function FinancialVoucher({
  transaction,
  invoiceNumber,
  currency = "YER",
  organizationName = "مؤسسة M.GH.AL الخيرية",
  logoUrl,
  stampUrl,
  signatureUrl,
  contactPhone = "+967 776 778 675",
  onClose,
  className = "",
  ...props
}, ref) {
  const typeLower = (transaction.transactionType || "").toLowerCase();
  const isReceipt =
    typeLower === "debit" ||
    typeLower === "revenue" ||
    typeLower === "income" ||
    transaction.entityType === "supporter_contribution";
  const voucherTitle = isReceipt ? "سند قبض مالي" : "سند صرف مالي";
  const voucherPrefix = isReceipt ? "REC" : "PAY";
  const formattedVoucherNumber = invoiceNumber || `${voucherPrefix}-${String(transaction.id).padStart(6, "0")}`;

  const formattedDate = new Date(transaction.date).toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const formattedAmount = new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(transaction.amount);

  const amountInWords = `${numberToArabicWords(transaction.amount)} ريال يمني لا غير`;
  const creatorName = transaction.createdBy?.name || transaction.createdBy?.username || "مدير النظام";

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="voucher-preview-shell">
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
            color: #000000 !important;
          }

          body * {
            visibility: hidden !important;
          }

          .voucher-print-root,
          .voucher-print-root * {
            visibility: visible !important;
          }

          .voucher-print-root {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
            padding: 0 !important;
          }

          .voucher-screen-only {
            display: none !important;
          }
        }
      `}</style>

      {/* Screen action controls */}
      <div className="voucher-screen-only mb-4 flex flex-wrap items-center justify-between gap-3 text-right" dir="rtl">
        <div className="rounded-2xl border border-cyan-400/20 bg-black/40 backdrop-blur-md px-4 py-2.5 text-xs font-bold text-cyan-100">
          مستند مالي جاهز للطباعة والتصدير A4
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-2.5 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/20"
          >
            🖨️ طباعة المستند
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-white/10 bg-white/5 px-5 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
            >
              إغلاق المعاينة
            </button>
          )}
        </div>
      </div>

      {/* Printable Voucher Paper */}
      <article
        ref={ref}
        className={`voucher-print-root relative mx-auto w-full max-w-[210mm] rounded-[1.6rem] bg-white p-8 text-slate-900 shadow-[0_30px_90px_rgba(15,23,42,0.16)] print:rounded-none print:shadow-none print:p-0 ${className}`}
        dir="rtl"
        {...props}
      >
        {/* Header Block */}
        <div className="border-b-2 border-slate-300 pb-6 relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none text-[7rem] font-black tracking-[0.2em] text-slate-900 select-none flex justify-center items-center z-0">
            APEX
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 relative z-10">
            {/* Right: Organization Logo & Info */}
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={organizationName}
                  className="h-16 w-16 rounded-2xl object-contain border border-slate-200 bg-white p-1 grayscale"
                />
              ) : (
                <div className="flex h-16 w-16 flex-col justify-center items-center rounded-2xl border border-slate-300 bg-slate-50 shadow-sm">
                  <span className="text-lg font-black tracking-wider text-slate-800 leading-none">M.GH</span>
                  <span className="text-[9px] font-bold text-slate-500 tracking-widest mt-1">APEX</span>
                </div>
              )}
              <div>
                <h1 className="text-[15px] font-black text-slate-900 tracking-wide">M.GH.AL ERP</h1>
                <p className="mt-0.5 text-[10px] text-slate-500 font-bold tracking-widest">الإنسانية تجمعنا</p>
                <p className="mt-0.5 text-[10px] text-slate-500 font-bold">قسم الشؤون المالية والحسابات</p>
                {contactPhone && <p className="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">{contactPhone}</p>}
              </div>
            </div>

            {/* Middle: Voucher Title & Badge */}
            <div className="text-center">
              <h2 className="text-2xl font-black text-slate-900 tracking-wide">
                {voucherTitle}
              </h2>
              <div className="mt-4 inline-flex items-center rounded-sm border border-slate-300 bg-slate-50 px-4 py-1.5 text-xs font-black text-slate-700 font-mono tracking-widest">
                {formattedVoucherNumber}
              </div>
            </div>

            {/* Left: Metadata */}
            <div className="text-left text-xs text-slate-600 space-y-1">
              <p><span className="font-bold text-slate-400">التاريخ:</span> {formattedDate}</p>
              <p><span className="font-bold text-slate-400">الحالة:</span> معتمد ومرحل</p>
              <p><span className="font-bold text-slate-400">العملة:</span> {currency}</p>
            </div>
          </div>
        </div>

        {/* Amount Box */}
        <div className="my-6 grid grid-cols-[1fr_2fr] gap-4">
          <div className="rounded-xl border-2 border-[#0c2444] bg-[#f0f4f8] p-4 text-center">
            <span className="block text-[11px] font-bold text-slate-500 uppercase">المبلــــغ بالأرقام</span>
            <span className="mt-1 block text-xl font-black text-[#0c2444]" dir="ltr">
              {formattedAmount}
            </span>
          </div>
          <div className="rounded-xl border border-slate-300 p-4 flex flex-col justify-center">
            <span className="block text-[11px] font-bold text-slate-400">المبلــــغ بالحروف</span>
            <span className="mt-1 block text-sm font-black text-[#7c5f12]">
              {amountInWords}
            </span>
          </div>
        </div>

        {/* Ledger Details */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-[#fafbfc] p-5">
            <h3 className="mb-3 text-xs font-bold text-[#0c2444] uppercase tracking-wider">التوجيه المالي وحساب الأستاذ</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <span className="block text-[10px] text-slate-400">اسم الحساب الرئيسي</span>
                <span className="mt-0.5 block text-xs font-black text-slate-800">{transaction.account.name}</span>
                <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-mono text-slate-600">
                  {transaction.account.code}
                </span>
              </div>
              <div className="rounded-lg bg-white p-3 border border-slate-200">
                <span className="block text-[10px] text-slate-400">مركز التكلفة</span>
                <span className="mt-0.5 block text-xs font-black text-slate-800">
                  {transaction.costCenter ? transaction.costCenter.name : "المركز العام"}
                </span>
                {transaction.costCenter && (
                  <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-mono text-slate-600">
                    {transaction.costCenter.code}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Description & Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <span className="block text-[11px] font-bold text-slate-400">وذلك عن (البيـــــــــان)</span>
              <p className="mt-2 text-sm leading-7 font-semibold text-slate-800 border-b border-dashed border-slate-300 pb-2">
                {transaction.notes || "لا يوجد شرح تفصيلي مسجل."}
              </p>
            </div>

            {/* Beneficiary / Patient Reference */}
            {transaction.patientName && (
              <div className="grid grid-cols-[auto_1fr] items-center gap-3 bg-[#f0f9ff] border border-sky-100 rounded-lg p-3">
                <span className="text-lg">👤</span>
                <div>
                  <span className="block text-[10px] text-sky-600 font-bold">المستفيد / المريض</span>
                  <span className="text-xs font-black text-sky-950">{transaction.patientName}</span>
                  {transaction.entityId && (
                    <span className="mr-2 text-[10px] text-sky-500 font-mono">(رقم ملف: #{transaction.entityId})</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Signature Box */}
        <div className="mt-12 grid grid-cols-4 gap-4 text-center">
          <div className="flex flex-col justify-between h-28 p-2 border border-slate-200 rounded-xl bg-[#fafbfc]">
            <span className="text-xs font-bold text-slate-400">المُحاسب المختص</span>
            <div className="text-[11px] text-slate-500">
              <p className="border-t border-dashed border-slate-300 pt-1.5">{creatorName}</p>
            </div>
          </div>

          <div className="flex flex-col justify-between h-28 p-2 border border-slate-200 rounded-xl bg-[#fafbfc]">
            <span className="text-xs font-bold text-slate-400">مراجعة الحسابات</span>
            <div className="text-[11px] text-slate-500">
              <p className="border-t border-dashed border-slate-300 pt-1.5">شؤون الحسابات</p>
            </div>
          </div>

          <div className="flex flex-col justify-between h-28 p-2 border border-slate-200 rounded-xl bg-[#fafbfc]">
            <span className="text-xs font-bold text-slate-400">توقيع المستلم</span>
            <div className="text-[11px] text-slate-500">
              <p className="border-t border-dashed border-slate-300 pt-1.5">________________</p>
            </div>
          </div>

          <div className="flex flex-col justify-between h-28 p-2 border border-slate-200 rounded-xl bg-[#fafbfc]">
            <span className="text-xs font-bold text-slate-400">المدير العام والختم</span>
            <div className="flex justify-center items-end gap-1">
              {signatureUrl ? (
                <img src={signatureUrl} alt="توقيع المدير" className="h-8 object-contain mb-1" />
              ) : null}
              {stampUrl ? (
                <img src={stampUrl} alt="الختم الرسمي" className="h-10 w-10 object-contain" />
              ) : (
                <div className="grid h-10 w-10 place-items-center rounded-full border-2 border-slate-300 text-[8px] font-black text-slate-400 mb-1">
                  الختم
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Banner */}
        <div className="mt-8 border-t border-slate-200 pt-4 flex items-center justify-between">
          <div className="text-[10px] text-slate-400 leading-relaxed text-right max-w-[70%]">
            <p className="font-bold tracking-widest text-slate-500 mb-1">AUDIT TRAIL VERIFIED</p>
            <p>تم توليد هذا السند تلقائيًا بواسطة نظام إدارة موارد M.GH.AL ERP. السند ساري المفعول قانونيًا بمجرد توقيعه واعتماده.</p>
            <p className="font-mono mt-0.5 text-[9px] text-slate-300">{formattedVoucherNumber} | {formattedDate}</p>
          </div>
          <div className="h-16 w-16 border border-slate-300 bg-slate-50 p-1 flex items-center justify-center relative">
            <div className="absolute inset-1 border-[2px] border-dashed border-slate-300"></div>
            <span className="text-[8px] font-bold text-slate-400 tracking-wider">QR CODE</span>
          </div>
        </div>
      </article>
    </div>
  );
});

export default FinancialVoucher;
