import type {
  AccountStatus,
  AppSection,
  AppUser,
  EmploymentStatus,
  UserRole,
} from "@/types/auth";

export type EmployeeRecord = AppUser;

export interface EmployeeFormValues {
  name: string;
  username: string;
  password: string;
  phone: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  branch: string;
  department: string;
  employmentStatus: EmploymentStatus;
  accountStatus: AccountStatus;
  approvalNotes: string;
  notes: string;
  profileImageUrl: string;
}

export interface EmployeePermissionFormValue {
  module: AppSection;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
}

export const EMPTY_EMPLOYEE_FORM: EmployeeFormValues = {
  name: "",
  username: "",
  password: "",
  phone: "",
  email: "",
  role: "إداري",
  jobTitle: "",
  branch: "",
  department: "",
  employmentStatus: "على رأس العمل",
  accountStatus: "جديد",
  approvalNotes: "",
  notes: "",
  profileImageUrl: "",
};
