import type { TreatmentRecord } from "@/types/pharmacy";

export const initialTreatments: TreatmentRecord[] = [
  {
    id: 1,
    caseId: 1,
    patientName: "عبدالله محمد",
    diagnosis: "كسر في الساق ومتابعة علاج طبيعي",
    medicineName: "مضاد التهاب",
    quantity: 1,
    sourceType: "outside",
    providerName: "صيدلية خارجية",
    price: 18500,
    notes: "صرف أول دفعة علاج لمدة أسبوع.",
    createdAt: "2026-04-20T11:20:00.000Z",
  },
  {
    id: 2,
    caseId: 2,
    patientName: "سميرة عبدالرحمن",
    diagnosis: "فشل كلوي وجلسات متكررة",
    medicineName: "محاليل علاجية",
    quantity: 2,
    sourceType: "inside",
    providerName: "هيئة المستشفى الجمهوري بحجة",
    price: 32000,
    notes: "وصفة داخلية مرتبطة بالخدمة.",
    createdAt: "2026-04-22T09:10:00.000Z",
  },
];
