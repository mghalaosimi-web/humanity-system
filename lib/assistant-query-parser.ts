export type IntentType = 
  | "patient_status" 
  | "case_cost" 
  | "case_remaining" 
  | "monthly_stats" 
  | "top_medicines" 
  | "top_cases" 
  | "low_stock_medicines"
  | "general_search";

export interface ParsedQuery {
  original: string;
  intent: IntentType;
  entities: {
    patientName?: string;
    caseNumber?: string;
    month?: number;
    year?: number;
  };
}

const INTENT_MAPPING: Record<IntentType, { keywords: string[], extract?: (text: string) => any }> = {
  patient_status: {
    keywords: ["حالة المريض", "مريض", "بيانات المريض"],
    extract: (text) => {
      const match = text.match(/مريض ([\w\sأ-ي]+)/i);
      return { patientName: match ? match[1].trim() : undefined };
    }
  },
  case_cost: {
    keywords: ["كم صرفنا", "تكلفة حالة", "مصروفات حالة", "تكلفة"],
    extract: (text) => {
      const match = text.match(/حالة (\w+)/i) || text.match(/رقم (\w+)/i);
      return { caseNumber: match ? match[1].trim() : undefined };
    }
  },
  case_remaining: {
    keywords: ["متبقي", "المتبقي من اعتماد", "رصيد حالة"],
    extract: (text) => {
      const match = text.match(/حالة (\w+)/i) || text.match(/رقم (\w+)/i);
      return { caseNumber: match ? match[1].trim() : undefined };
    }
  },
  top_cases: {
    keywords: ["أعلى 10 حالات", "اعلى 10", "أعلى حالات تكلفة", "أكثر الحالات تكلفة"],
  },
  top_medicines: {
    keywords: ["أكثر الأدوية", "اكثر الادوية", "الأدوية الأكثر صرفا"],
  },
  low_stock_medicines: {
    keywords: ["نواقص", "الأدوية الناقصة", "أدوية قاربت على الانتهاء", "نقص المخزون"],
  },
  monthly_stats: {
    keywords: ["فحوصات هذا الشهر", "هذا الشهر", "إحصائيات الشهر", "كم مريض هذا الشهر"],
    extract: () => {
      const now = new Date();
      return { month: now.getMonth() + 1, year: now.getFullYear() };
    }
  },
  general_search: {
    keywords: [],
  }
};

export function parseAssistantQuery(query: string): ParsedQuery {
  const text = query.toLowerCase();
  
  let bestIntent: IntentType = "general_search";
  let entities = {};

  // Find the first matching intent
  for (const [intent, config] of Object.entries(INTENT_MAPPING) as [IntentType, any][]) {
    if (config.keywords.some((kw: string) => text.includes(kw.toLowerCase()))) {
      bestIntent = intent;
      if (config.extract) {
        entities = { ...entities, ...config.extract(text) };
      }
      break;
    }
  }

  // Fallbacks or combined entity extraction could go here

  return {
    original: query,
    intent: bestIntent,
    entities
  };
}
