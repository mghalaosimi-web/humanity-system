import { mapDbEmployeeAllowance } from "@/lib/db-mappers";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";
import type { PermissionKey } from "@/lib/user-access";

export const EMPLOYEE_ALLOWANCE_SOURCE_TYPES = [
  { key: "manager", label: "من المدير" },
  { key: "support", label: "دعم" },
  { key: "transport", label: "بدل مواصلات" },
  { key: "allowance", label: "بدل / استلام" },
  { key: "other", label: "أخرى" },
] as const;

export function getEmployeeAllowanceSourceLabel(sourceType?: string | null) {
  return (
    EMPLOYEE_ALLOWANCE_SOURCE_TYPES.find((item) => item.key === sourceType)?.label ||
    sourceType ||
    "أخرى"
  );
}

export function hasEmployeeAllowancePermission(
  keys: string[],
  permission: PermissionKey | PermissionKey[],
) {
  const required = Array.isArray(permission) ? permission : [permission];
  return required.some((item) => keys.includes(item));
}

export function getAllowanceMonthYear(value?: string | Date | null) {
  const date = value ? new Date(value) : new Date();
  return {
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  };
}

export function normalizeEmployeeAllowanceRecord(record: Parameters<typeof mapDbEmployeeAllowance>[0]) {
  return mapDbEmployeeAllowance(record) as EmployeeAllowanceRecord;
}
