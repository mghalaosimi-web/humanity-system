export interface TreatmentRecord {
  id: number;
  caseId?: number;
  patientName: string;
  diagnosis: string;
  medicineName: string;
  quantity: number;
  sourceType: "inside" | "outside";
  providerName: string;
  prescriptionImageUrl?: string | null;
  price: number;
  notes: string;
  createdAt: string;
}

export interface TreatmentFormValues {
  medicineName: string;
  quantity: string;
  sourceType: "inside" | "outside";
  providerName: string;
  price: string;
  prescriptionImageUrl: string;
  notes: string;
}
