export const SUPPLY_TYPES = ["جهاز", "أداة جراحية", "عملية"] as const;

export type SupplyType = (typeof SUPPLY_TYPES)[number];

export interface MedicalSupplyRecord {
  id: number;
  patientName: string;
  patientSource: "حالة" | "سجين" | "مباشر";
  supplyType: SupplyType;
  supplyName: string;
  price: number;
  notes: string;
  createdAt: string;
}

export interface MedicalSupplyFormValues {
  patientName: string;
  patientSource: "حالة" | "سجين" | "مباشر";
  supplyType: SupplyType | "";
  supplyName: string;
  price: string;
  notes: string;
}
