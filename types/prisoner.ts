import { ApprovalType } from "@/types/case";

export interface PrisonerRecord {
  id: number;
  photo?: string | null;
  profileImageUrl?: string | null;
  name: string;
  nationalId?: string | null;
  prisonerNumber: string;
  caseNumber?: string | null;
  caseType?: string | null;
  prisonName: string;
  prisonCity: string;
  authority: string;
  treatmentReason: string;
  hospital: string;
  diagnosis: string;
  status?: string;
  entryDate?: string | null;
  expectedReleaseDate?: string | null;
  actualReleaseDate?: string | null;
  assignedEmployee?: string | null;
  referredToSanaa: boolean;
  approvedType: ApprovalType;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
  createdAt: string;
  
  // Financial extensions used by the finance tab
  totalRequiredAmount: number;
  totalPaidAmount: number;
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

export interface PrisonerCaseRecord {
  id: number;
  description: string;
  courtName?: string;
  lawyerName?: string;
  status: string;
  lastUpdateDate: string;
}

export interface PrisonerTransactionRecord {
  id: number;
  date: string;
  type: string; // INCOME, EXPENSE
  amount: number;
  accountName?: string;
  costCenterName?: string;
  notes?: string;
}

export interface SupporterContributionRecord {
  id: number;
  supporterName: string;
  amount: number;
  amountCommitted?: number;
  amountPaid?: number;
  remaining?: number;
  notes?: string;
  createdAt: string;
}

export interface PrisonerAttachmentRecord {
  id: number;
  fileUrl: string;
  type: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PrisonerLogRecord {
  id: number;
  action: string;
  details: string;
  createdAt: string;
  createdBy?: string | null;
}

export interface SupporterRecord {
  id: number;
  name: string;
  type: string;
  contactInfo?: string;
  phone?: string;
  createdAt: string;
}
