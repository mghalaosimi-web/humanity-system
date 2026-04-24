import { MedicalSupplyRecord } from "@/types/supply";

export const initialSupplies: MedicalSupplyRecord[] = [
  {
    id: 1,
    patientName: "عبدالله محمد",
    patientSource: "حالة",
    supplyType: "جهاز",
    supplyName: "جهاز شفط سوائل",
    price: 45000,
    notes: "مستلزم مؤقت مرتبط بمتابعة ما بعد العملية.",
    createdAt: "2026-04-22T10:00:00.000Z",
  },
  {
    id: 2,
    patientName: "ماهر قاسم",
    patientSource: "سجين",
    supplyType: "أداة جراحية",
    supplyName: "صفيحة ومسمار تثبيت",
    price: 68000,
    notes: "تم توريدها عبر ملف السجين العلاجي.",
    createdAt: "2026-04-23T08:30:00.000Z",
  },
];
