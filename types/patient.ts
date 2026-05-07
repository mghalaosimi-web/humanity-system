export interface PatientCaseApprovalRecord {
  id: number;
  approvalNumber?: string;
  type: string;
  amount: number;
  hasLimit?: boolean;
  dayLimit?: number | null;
  reason?: string | null;
  notes?: string | null;
  status?: string;
  approvedAt?: string;
  createdAt?: string;
}

export interface PatientCaseExpenseRecord {
  id: number;
  category: string;
  description?: string | null;
  amount: number;
  quantity: number;
  total: number;
  source?: string;
  createdAt?: string;
}

export interface PatientTimelineRecord {
  id: number;
  action: string;
  description?: string | null;
  createdAt: string;
}

export interface PatientCaseRecord {
  id: number;
  hospital?: string | null;
  doctor?: string | null;
  caseType: string;
  status: string;
  estimatedCost: number;
  approvedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  sponsor?: string | null;
  createdAt: string;
  approvals?: PatientCaseApprovalRecord[];
  expenses?: PatientCaseExpenseRecord[];
  timelines?: PatientTimelineRecord[];
  services?: Array<Record<string, unknown>>;
  prescriptions?: Array<Record<string, unknown>>;
}

export interface PatientRecord {
  id: number;
  fullName: string;
  phone?: string | null;
  age?: number | null;
  gender?: string | null;
  city?: string | null;
  companionName?: string | null;
  companionPhone?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
  cases?: PatientCaseRecord[];
}
