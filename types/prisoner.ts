import { ApprovalType } from "@/types/case";

export interface PrisonerRecord {
  id: number;
  profileImageUrl?: string | null;
  name: string;
  prisonerNumber: string;
  prisonName: string;
  prisonCity: string;
  authority: string;
  treatmentReason: string;
  hospital: string;
  diagnosis: string;
  referredToSanaa: boolean;
  approvedType: ApprovalType;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
  createdAt: string;
}

export interface PrisonerFormValues {
  name: string;
  profileImageUrl: string;
  prisonerNumber: string;
  prisonName: string;
  prisonCity: string;
  authority: string;
  treatmentReason: string;
  hospital: string;
  diagnosis: string;
  referredToSanaa: boolean;
  approvedType: ApprovalType | "";
  approvedAmount: string;
  usedAmount: string;
  notes: string;
}
