import type { AccountStatus } from "@/types/auth";
import type { EmployeeRecord } from "@/types/employee";

export function getEmployeeStatusTone(status: AccountStatus) {
  if (status === "نشط") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  }

  if (status === "بانتظار موافقة مدير النظام" || status === "بانتظار التحقق") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }

  if (status === "مرفوض" || status === "موقوف") {
    return "border-rose-500/30 bg-rose-500/10 text-rose-300";
  }

  return "border-slate-500/20 bg-slate-500/10 text-[var(--text-muted)]";
}

export function getEmployeeStats(employees: EmployeeRecord[]) {
  return {
    total: employees.length,
    active: employees.filter((employee) => employee.accountStatus === "نشط").length,
    pending: employees.filter(
      (employee) => employee.accountStatus === "بانتظار موافقة مدير النظام",
    ).length,
    suspended: employees.filter((employee) => employee.accountStatus === "موقوف").length,
  };
}

export function filterEmployees(employees: EmployeeRecord[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return employees;
  }

  return employees.filter((employee) =>
    [
      employee.name,
      employee.username,
      employee.employeeNumber,
      employee.phone,
      employee.role,
      employee.branch,
      employee.department,
    ].some((value) => value.toLowerCase().includes(normalized)),
  );
}
