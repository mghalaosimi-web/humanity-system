import type { Prisma } from "@prisma/client";

export type ReportPeriod = "today" | "week" | "month" | "year" | "custom";

export type ResolvedPeriod = {
  period: ReportPeriod;
  from: Date | null;
  to: Date | null;
  label: string;
};

type SearchParamsLike =
  | URLSearchParams
  | {
      get(name: string): string | null;
    };

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function startOfWeek(date: Date) {
  const next = startOfDay(date);
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  return next;
}

function endOfWeek(date: Date) {
  const next = startOfWeek(date);
  next.setDate(next.getDate() + 6);
  return endOfDay(next);
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0);
}

function endOfYear(date: Date) {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}

function parseDate(value: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function resolveReportPeriod(searchParams: SearchParamsLike): ResolvedPeriod {
  const requestedPeriod = String(searchParams.get("period") || "month").trim().toLowerCase() as ReportPeriod;
  const period: ReportPeriod =
    requestedPeriod === "today" ||
    requestedPeriod === "week" ||
    requestedPeriod === "month" ||
    requestedPeriod === "year" ||
    requestedPeriod === "custom"
      ? requestedPeriod
      : "month";

  const today = new Date();
  const fromInput = parseDate(searchParams.get("from"));
  const toInput = parseDate(searchParams.get("to"));

  if (period === "custom") {
    return {
      period,
      from: fromInput ? startOfDay(fromInput) : null,
      to: toInput ? endOfDay(toInput) : null,
      label: "نطاق مخصص",
    };
  }

  if (period === "today") {
    return {
      period,
      from: startOfDay(today),
      to: endOfDay(today),
      label: "اليوم",
    };
  }

  if (period === "week") {
    return {
      period,
      from: startOfWeek(today),
      to: endOfWeek(today),
      label: "هذا الأسبوع",
    };
  }

  if (period === "year") {
    return {
      period,
      from: startOfYear(today),
      to: endOfYear(today),
      label: "هذه السنة",
    };
  }

  return {
    period: "month",
    from: startOfMonth(today),
    to: endOfMonth(today),
    label: "هذا الشهر",
  };
}

export function buildDateRangeFilter(
  field: string,
  range: ResolvedPeriod,
): Record<string, Prisma.DateTimeFilter> | Record<string, never> {
  const filter = toDateTimeFilter(range);

  if (!filter) {
    return {};
  }

  return { [field]: filter };
}

export function toDateTimeFilter(range: ResolvedPeriod): Prisma.DateTimeFilter | null {
  const filter: Prisma.DateTimeFilter = {};

  if (range.from) {
    filter.gte = range.from;
  }

  if (range.to) {
    filter.lte = range.to;
  }

  if (!Object.keys(filter).length) {
    return null;
  }

  return filter;
}

export function getCaseFinancialStatus(input: {
  approved: number;
  spent: number;
  hasOpenApproval?: boolean;
}) {
  if (input.hasOpenApproval) return "اعتماد مفتوح";
  if (input.approved <= 0 && input.spent <= 0) return "لم يبدأ";
  if (input.approved > 0 && input.spent > input.approved) return "تجاوز السقف";
  if (input.approved > 0 && input.spent >= input.approved * 0.85) return "قريب من الانتهاء";
  if (input.approved > 0 && input.spent > 0) return "تحت العلاج";
  if (input.approved > 0 && input.spent === 0) return "نشط";
  return "بدون اعتماد";
}

export function normalizeExpenseCategoryLabel(category: string | null | undefined) {
  const value = String(category || "").trim().toLowerCase();
  if (value.includes("lab")) return "Lab";
  if (value.includes("radio")) return "Radiology";
  if (value.includes("medic")) return "Medication";
  if (value.includes("surg")) return "Surgery";
  if (value.includes("emer")) return "Emergency";
  if (value.includes("admin")) return "Administrative";
  if (value.includes("compan")) return "Companion";
  if (value.includes("trans")) return "Transport";
  return "Medical";
}

export function isCaseOpenStatus(status: string | null | undefined) {
  const value = String(status || "").trim().toLowerCase();
  return value.includes("فتح") || value.includes("new") || value.includes("active") || value.includes("نشط");
}

export function isCaseClosedStatus(status: string | null | undefined) {
  const value = String(status || "").trim().toLowerCase();
  return value.includes("منته") || value.includes("مغلق") || value.includes("closed") || value.includes("complete");
}
