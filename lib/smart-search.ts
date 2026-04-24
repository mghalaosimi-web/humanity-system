import {
  formatCurrency,
  getCaseFinancialStatus,
  getCaseRemainingAmount,
} from "@/lib/cases";
import {
  getPrisonerFinancialStatus,
  getPrisonerRemainingAmount,
} from "@/lib/prisoners";
import type { CaseRecord } from "@/types/case";
import type { TreatmentRecord } from "@/types/pharmacy";
import type { PrisonerRecord } from "@/types/prisoner";
import type { MedicalSupplyRecord } from "@/types/supply";

export type SmartSearchEntity = {
  id: string;
  type: "حالة" | "سجين";
  name: string;
  subtitle: string;
  hospital: string;
  branch: string;
  diagnosis: string;
  approvedType: string;
  approvedAmount: number;
  usedAmount: number;
  remainingAmount: number | null;
  financialStatus: string;
  notes: string;
  createdAt: string;
  treatments: TreatmentRecord[];
  supplies: MedicalSupplyRecord[];
  totalTreatments: number;
  totalSupplies: number;
  totalSpent: number;
};

export type SmartSearchResult = {
  query: string;
  intent: "بحث" | "مصروف" | "حالة" | "أدوية" | "مستلزمات";
  extractedName: string;
  answer: string;
  suggestions: string[];
  entities: SmartSearchEntity[];
};

type SmartSearchInput = {
  query: string;
  cases: CaseRecord[];
  prisoners: PrisonerRecord[];
  treatments: TreatmentRecord[];
  supplies: MedicalSupplyRecord[];
};

const stopWords = [
  "ابحث",
  "بحث",
  "عن",
  "كم",
  "صرف",
  "المصروف",
  "مصروف",
  "على",
  "ما",
  "ماهي",
  "ما",
  "حالة",
  "الحالة",
  "بيانات",
  "اعرض",
  "اظهر",
  "الأدوية",
  "ادوية",
  "دواء",
  "المستلزمات",
  "مستلزمات",
  "الاعتماد",
  "اعتماد",
  "؟",
  "?",
];

export function runSmartSearch({
  query,
  cases,
  prisoners,
  treatments,
  supplies,
}: SmartSearchInput): SmartSearchResult {
  const cleanQuery = query.trim();
  const intent = detectIntent(cleanQuery);
  const extractedName = extractName(cleanQuery);
  const entities = buildEntities(cases, prisoners, treatments, supplies);
  const matchedEntities = matchEntities(entities, extractedName || cleanQuery);
  const suggestions = buildSuggestions(entities);

  if (!cleanQuery) {
    return {
      query,
      intent: "بحث",
      extractedName: "",
      answer: "اكتب سؤالًا مثل: ابحث عن أحمد، كم صرف على خالد؟ أو ما حالة عبدالله؟",
      suggestions,
      entities: [],
    };
  }

  if (matchedEntities.length === 0) {
    return {
      query,
      intent,
      extractedName,
      answer:
        "لم أجد ملفًا مطابقًا للسؤال. جرّب كتابة الاسم الأول أو اسم السجين/الحالة بشكل أوضح.",
      suggestions,
      entities: [],
    };
  }

  return {
    query,
    intent,
    extractedName,
    answer: buildAnswer(intent, matchedEntities),
    suggestions,
    entities: matchedEntities,
  };
}

function buildEntities(
  cases: CaseRecord[],
  prisoners: PrisonerRecord[],
  treatments: TreatmentRecord[],
  supplies: MedicalSupplyRecord[],
): SmartSearchEntity[] {
  const caseEntities = cases.map((item) => {
    const entityTreatments = findLinkedTreatments(item.name, treatments);
    const entitySupplies = findLinkedSupplies(item.name, supplies);
    const totalTreatments = sumPrices(entityTreatments);
    const totalSupplies = sumPrices(entitySupplies);

    return {
      id: `case-${item.id}`,
      type: "حالة" as const,
      name: item.name,
      subtitle: item.caseType,
      hospital: item.hospital,
      branch: item.branch,
      diagnosis: item.diagnosis,
      approvedType: item.approvedType,
      approvedAmount: item.approvedAmount,
      usedAmount: item.usedAmount,
      remainingAmount: getCaseRemainingAmount(item),
      financialStatus: getCaseFinancialStatus(item),
      notes: item.notes,
      createdAt: item.createdAt,
      treatments: entityTreatments,
      supplies: entitySupplies,
      totalTreatments,
      totalSupplies,
      totalSpent: item.usedAmount + totalTreatments + totalSupplies,
    };
  });

  const prisonerEntities = prisoners.map((item) => {
    const entityTreatments = findLinkedTreatments(item.name, treatments);
    const entitySupplies = findLinkedSupplies(item.name, supplies);
    const totalTreatments = sumPrices(entityTreatments);
    const totalSupplies = sumPrices(entitySupplies);

    return {
      id: `prisoner-${item.id}`,
      type: "سجين" as const,
      name: item.name,
      subtitle: `${item.prisonName} - ${item.authority}`,
      hospital: item.hospital,
      branch: item.prisonCity,
      diagnosis: item.diagnosis,
      approvedType: item.approvedType,
      approvedAmount: item.approvedAmount,
      usedAmount: item.usedAmount,
      remainingAmount: getPrisonerRemainingAmount(item),
      financialStatus: getPrisonerFinancialStatus(item),
      notes: item.notes,
      createdAt: item.createdAt,
      treatments: entityTreatments,
      supplies: entitySupplies,
      totalTreatments,
      totalSupplies,
      totalSpent: item.usedAmount + totalTreatments + totalSupplies,
    };
  });

  return [...caseEntities, ...prisonerEntities].sort(
    (a, b) => b.totalSpent - a.totalSpent,
  );
}

function detectIntent(query: string): SmartSearchResult["intent"] {
  const normalized = normalizeArabic(query);

  if (["صرف", "مصروف", "تكلفة", "كلف", "اعتماد"].some((word) => normalized.includes(word))) {
    return "مصروف";
  }

  if (["دواء", "ادوية", "علاج", "صيدلية"].some((word) => normalized.includes(word))) {
    return "أدوية";
  }

  if (["مستلزم", "عملية", "جهاز", "اداة"].some((word) => normalized.includes(word))) {
    return "مستلزمات";
  }

  if (["حالة", "وضع", "status"].some((word) => normalized.includes(word))) {
    return "حالة";
  }

  return "بحث";
}

function extractName(query: string) {
  const normalized = normalizeArabic(query);
  const words = normalized
    .split(/\s+/)
    .map((word) => word.replace(/[^\u0621-\u064Aa-zA-Z0-9]/g, ""))
    .filter(Boolean)
    .filter((word) => !stopWords.map(normalizeArabic).includes(word));

  return words.join(" ");
}

function matchEntities(entities: SmartSearchEntity[], searchText: string) {
  const normalizedSearch = normalizeArabic(searchText);
  const tokens = normalizedSearch.split(/\s+/).filter((token) => token.length > 1);

  if (tokens.length === 0) {
    return [];
  }

  return entities
    .map((entity) => {
      const haystack = normalizeArabic(
        [
          entity.name,
          entity.subtitle,
          entity.hospital,
          entity.branch,
          entity.diagnosis,
          entity.notes,
        ].join(" "),
      );
      const score = tokens.reduce(
        (sum, token) => sum + (haystack.includes(token) ? 1 : 0),
        0,
      );

      return { entity, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.entity.totalSpent - a.entity.totalSpent)
    .slice(0, 6)
    .map((item) => item.entity);
}

function buildAnswer(intent: SmartSearchResult["intent"], entities: SmartSearchEntity[]) {
  const primary = entities[0];

  if (intent === "مصروف") {
    return `إجمالي ما صُرف على ${primary.name} هو ${formatCurrency(primary.totalSpent)}، منها ${formatCurrency(primary.usedAmount)} من الاعتماد، و${formatCurrency(primary.totalTreatments)} أدوية، و${formatCurrency(primary.totalSupplies)} مستلزمات.`;
  }

  if (intent === "أدوية") {
    return primary.treatments.length
      ? `وجدت ${primary.treatments.length} سجل دواء لـ ${primary.name} بإجمالي ${formatCurrency(primary.totalTreatments)}.`
      : `لا توجد أدوية مسجلة باسم ${primary.name} حتى الآن.`;
  }

  if (intent === "مستلزمات") {
    return primary.supplies.length
      ? `وجدت ${primary.supplies.length} سجل مستلزمات لـ ${primary.name} بإجمالي ${formatCurrency(primary.totalSupplies)}.`
      : `لا توجد مستلزمات طبية مسجلة باسم ${primary.name} حتى الآن.`;
  }

  if (intent === "حالة") {
    return `${primary.name} (${primary.type}) حالته المالية: ${primary.financialStatus}، التشخيص: ${primary.diagnosis}، والمستشفى: ${primary.hospital}.`;
  }

  return `وجدت ${entities.length} نتيجة مطابقة. أقرب نتيجة هي ${primary.name} بإجمالي مصروف ${formatCurrency(primary.totalSpent)} وحالة مالية ${primary.financialStatus}.`;
}

function buildSuggestions(entities: SmartSearchEntity[]) {
  return entities.slice(0, 4).map((entity) => `ما حالة ${entity.name}؟`);
}

function findLinkedTreatments(name: string, treatments: TreatmentRecord[]) {
  const normalizedName = normalizeArabic(name);
  return treatments.filter((item) =>
    namesOverlap(normalizedName, normalizeArabic(item.patientName)),
  );
}

function findLinkedSupplies(name: string, supplies: MedicalSupplyRecord[]) {
  const normalizedName = normalizeArabic(name);
  return supplies.filter((item) =>
    namesOverlap(normalizedName, normalizeArabic(item.patientName)),
  );
}

function namesOverlap(first: string, second: string) {
  if (first.includes(second) || second.includes(first)) {
    return true;
  }

  const firstTokens = first.split(/\s+/).filter((token) => token.length > 2);
  const secondTokens = second.split(/\s+/).filter((token) => token.length > 2);

  return firstTokens.some((token) => secondTokens.includes(token));
}

function sumPrices(records: Array<{ price: number }>) {
  return records.reduce((sum, item) => sum + item.price, 0);
}

function normalizeArabic(value: string) {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .trim();
}
