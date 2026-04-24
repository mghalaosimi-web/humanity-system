export interface EmployeeAllowanceRecord {
  id: number;
  employeeId: number;
  employeeName?: string | null;
  amount: number;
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
