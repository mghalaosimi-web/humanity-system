import type { PatientImportFieldMeta, PatientImportMapping } from "@/types/import";

function normalizeCell(value: string | null | undefined) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text || "";
}

export function normalizeArabicName(value: string | null | undefined) {
  return normalizeCell(value)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeHeader(value: string) {
  return normalizeArabicName(value)
    .split(/[\s_-]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export const PATIENT_IMPORT_FIELDS: PatientImportFieldMeta[] = [
  {
    key: "fullName",
    label: "الاسم الكامل",
    required: true,
    aliases: [
      "الاسم",
      "اسم المريض",
      "الاسم الكامل",
      "الاسم الرباعي",
      "اسم رباعي",
      "full name",
      "name",
      "patient name",
      "patient full name",
    ],
    description: "الحقل الأساسي المطلوب لإنشاء سجل المريض.",
  },
  {
    key: "phone",
    label: "الهاتف",
    aliases: [
      "الهاتف",
      "التلفون",
      "الجوال",
      "رقم الهاتف",
      "رقم الجوال",
      "phone",
      "mobile",
      "telephone",
      "cell",
    ],
    description: "يستخدم أيضًا لاكتشاف التكرارات بشكل آمن.",
  },
  {
    key: "age",
    label: "العمر",
    aliases: ["العمر", "السن", "سن", "العمر بالسنوات", "age", "years"],
    description: "رقم اختياري. أي قيمة غير رقمية ستظهر كخطأ.",
  },
  {
    key: "gender",
    label: "الجنس",
    aliases: ["الجنس", "النوع", "gender", "sex"],
    description: "سيتم تطبيع القيم الشائعة مثل ذكر/أنثى و male/female تلقائيًا.",
  },
  {
    key: "city",
    label: "المدينة",
    aliases: ["المدينة", "المحافظة", "المنطقة", "city", "governorate", "area", "region"],
    description: "أقرب حقل متاح في النظام لعنوان المريض المختصر.",
  },
  {
    key: "notes",
    label: "الملاحظات",
    aliases: ["الملاحظات", "ملاحظات", "ملاحظة", "تفاصيل", "notes", "note", "remarks"],
    description: "لأي معلومات إضافية ترافق السجل.",
  },
  {
    key: "createdAt",
    label: "تاريخ الإنشاء",
    aliases: [
      "التاريخ",
      "تاريخ التسجيل",
      "تاريخ الإنشاء",
      "تاريخ الادخال",
      "تاريخ الإدخال",
      "created at",
      "date",
      "created date",
      "registration date",
    ],
    description: "اختياري، وإذا كان غير صالح فسيظهر في قائمة الرفض بدل حفظه بصمت.",
  },
];

function scoreHeaderMatch(field: PatientImportFieldMeta, header: string) {
  const normalizedHeader = normalizeArabicName(header);
  const headerTokens = tokenizeHeader(header);

  let bestScore = 0;

  for (const alias of field.aliases) {
    const normalizedAlias = normalizeArabicName(alias);
    const aliasTokens = tokenizeHeader(alias);

    if (!normalizedAlias) continue;

    if (normalizedHeader === normalizedAlias) {
      bestScore = Math.max(bestScore, 100);
      continue;
    }

    if (normalizedHeader.includes(normalizedAlias) || normalizedAlias.includes(normalizedHeader)) {
      bestScore = Math.max(bestScore, 80);
      continue;
    }

    const intersectCount = aliasTokens.filter((token) => headerTokens.includes(token)).length;
    if (intersectCount > 0) {
      const tokenScore = Math.round((intersectCount / Math.max(aliasTokens.length, 1)) * 60);
      bestScore = Math.max(bestScore, tokenScore);
    }
  }

  return bestScore;
}

export function suggestPatientImportMapping(headers: string[]) {
  const mapping: PatientImportMapping = {};
  const usedHeaders = new Set<string>();

  for (const field of PATIENT_IMPORT_FIELDS) {
    const rankedHeaders = headers
      .map((header) => ({
        header,
        score: scoreHeaderMatch(field, header),
      }))
      .filter((item) => item.score >= 45)
      .sort((left, right) => right.score - left.score);

    const bestMatch = rankedHeaders.find((item) => !usedHeaders.has(item.header));
    if (bestMatch) {
      mapping[field.key] = bestMatch.header;
      usedHeaders.add(bestMatch.header);
    }
  }

  return mapping;
}
