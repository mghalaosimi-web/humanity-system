export const USER_ROLES = [
  "مالك النظام",
  "مدير النظام",
  "نائب المدير",
  "محاسب",
  "صيدلي",
  "إداري",
] as const;

export type UserRole = (typeof USER_ROLES)[number] | string;

export const ACCOUNT_STATUSES = [
  "جديد",
  "بانتظار التحقق",
  "بانتظار موافقة مدير النظام",
  "نشط",
  "مرفوض",
  "موقوف",
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number] | string;

export const EMPLOYMENT_STATUSES = [
  "على رأس العمل",
  "إجازة",
  "موقوف مؤقتًا",
  "منتهي",
] as const;

export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const APP_SECTIONS = [
  "dashboard",
  "patients",
  "cases",
  "prisoners",
  "employees",
  "finance",
  "pharmacy",
  "supplies",
  "foodBaskets",
  "reports",
  "activity",
  "chat",
  "ai",
  "hospitalServices",
  "settings",
  "attachments",
  "workflow",
] as const;

export type AppSection = (typeof APP_SECTIONS)[number];

export type PermissionAction =
  | "read"
  | "create"
  | "update"
  | "delete"
  | "approve"
  | "export";

export interface EmployeePermissionRecord {
  id: number;
  userId: number;
  module: AppSection;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  passwordSalt?: string;
  passwordHash?: string;
  phone: string;
  email?: string | null;
  role: UserRole;
  jobTitle: string;
  branch: string;
  department: string;
  employmentStatus: EmploymentStatus;
  accountStatus: AccountStatus;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  approvalNotes?: string | null;
  notes?: string | null;
  verificationCode?: string | null;
  lastLoginAt?: string | null;
  profileImageUrl?: string | null;
  createdAt: string;
  permissions?: EmployeePermissionRecord[];
  allowedModules?: AppSection[];
  mobilePermissions?: string[];
  permissionKeys?: string[];
}

export interface AuthSession {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  phone: string;
  role: UserRole;
  jobTitle: string;
  branch: string;
  department: string;
  accountStatus: AccountStatus;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  profileImageUrl?: string | null;
  permissions?: EmployeePermissionRecord[];
  allowedModules?: AppSection[];
  mobilePermissions?: string[];
  permissionKeys?: string[];
  token: string;
  issuedAt: string;
  expiresAt: string;
}
