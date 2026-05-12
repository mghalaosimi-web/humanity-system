export interface EmployeeAllowanceRecord {
  id: number;
  employeeId: number;
  employeeName?: string | null;
  amount: number;
  currency: string;
  sourceType: string;
  sourceName?: string | null;
  month: number;
  year: number;
  receivedAt: string;
  createdById?: number | null;
  createdByName?: string | null;
  updatedAt?: string | null;
  allowanceDate: string;
  reason: string;
  allowanceType: string;
  approvedById?: number | null;
  approvedByName?: string | null;
  notes: string;
  createdAt: string;
}

export interface EmployeeAllowanceFormValues {
  employeeId: string;
  amount: string;
  allowanceDate: string;
  reason: string;
  allowanceType: string;
  notes: string;
}
