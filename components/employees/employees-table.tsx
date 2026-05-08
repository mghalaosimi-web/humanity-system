import { getEmployeeStatusTone } from "@/lib/employees";
import type { EmployeeRecord } from "@/types/employee";

interface EmployeesTableProps {
  employees: EmployeeRecord[];
  attachmentCounts?: Record<number, number>;
  onEdit: (employee: EmployeeRecord) => void;
  onApprove: (employee: EmployeeRecord) => void;
  onSuspend: (employee: EmployeeRecord) => void;
  onReject: (employee: EmployeeRecord) => void;
  onResendCode: (employee: EmployeeRecord) => void;
  onResetPassword: (employee: EmployeeRecord) => void;
  onDelete: (employee: EmployeeRecord) => void;
  canEdit?: boolean;
  canApproveAccounts?: boolean;
  canDelete?: boolean;
}

export default function EmployeesTable({
  employees,
  attachmentCounts = {},
  onEdit,
  onApprove,
  onSuspend,
  onReject,
  onResendCode,
  onResetPassword,
  onDelete,
  canEdit = true,
  canApproveAccounts = true,
  canDelete = true,
}: EmployeesTableProps) {
  if (!employees.length) {
    return (
      <div className="rounded-[1.75rem] border border-dashed border-[var(--border-color)] bg-[var(--surface-2)] px-6 py-12 text-center text-[var(--text-muted)]">
        لا يوجد موظفون مطابقون للبحث أو الحالة الحالية.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
      <table className="w-full min-w-[1500px] text-right">
        <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
          <tr>
            {["الموظف", "اسم المستخدم", "الجوال", "الدور", "الفرع", "القسم", "الحساب", "آخر دخول", "إجراءات"].map(
              (head) => (
                <th key={head} className="px-4 py-4 font-bold">
                  {head}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id} className="border-t border-[var(--border-color)] align-top">
              <td className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] text-xs font-black text-[var(--text-muted)]"
                    style={
                      employee.profileImageUrl
                        ? {
                            backgroundImage: `url("${employee.profileImageUrl}")`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  >
                    {employee.profileImageUrl ? "" : "صورة"}
                  </div>
                  <div>
                    <div className="font-black">{employee.name}</div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">{employee.employeeNumber}</div>
                    <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                      المرفقات: {attachmentCounts[employee.id] ?? 0}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{employee.username}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{employee.phone}</td>
              <td className="px-4 py-4">
                <div className="font-semibold">{employee.role}</div>
                <div className="mt-1 text-xs text-[var(--accent)]">{employee.jobTitle || "بدون مسمى وظيفي"}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">{employee.employmentStatus}</div>
              </td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{employee.branch}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{employee.department}</td>
              <td className="px-4 py-4">
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${getEmployeeStatusTone(
                    employee.accountStatus,
                  )}`}
                >
                  {employee.accountStatus}
                </span>
                <div className="mt-2 text-xs text-[var(--text-muted)]">
                  {employee.phoneVerified ? "الجوال موثق" : "الجوال غير موثق"}
                </div>
              </td>
              <td className="px-4 py-4 text-sm text-[var(--text-muted)]">
                {employee.lastLoginAt ? new Date(employee.lastLoginAt).toLocaleString("ar-YE") : "لم يسجل دخول بعد"}
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  {canEdit ? (
                    <button type="button" onClick={() => onEdit(employee)} className={actionClass("sky")}>
                      تعديل
                    </button>
                  ) : null}
                  {canApproveAccounts ? (
                    <>
                      <button type="button" onClick={() => onApprove(employee)} className={actionClass("emerald")}>
                        اعتماد
                      </button>
                      <button type="button" onClick={() => onSuspend(employee)} className={actionClass("amber")}>
                        تعليق
                      </button>
                      <button type="button" onClick={() => onReject(employee)} className={actionClass("rose")}>
                        رفض
                      </button>
                    </>
                  ) : null}
                  {canEdit ? (
                    <>
                      <button type="button" onClick={() => onResendCode(employee)} className={actionClass("slate")}>
                        إرسال رمز
                      </button>
                      <button type="button" onClick={() => onResetPassword(employee)} className={actionClass("violet")}>
                        إعادة تعيين كلمة المرور
                      </button>
                    </>
                  ) : null}
                  {canDelete ? (
                    <button type="button" onClick={() => onDelete(employee)} className={actionClass("roseSoft")}>
                      حذف
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function actionClass(
  tone: "sky" | "emerald" | "amber" | "rose" | "slate" | "violet" | "roseSoft",
) {
  const map = {
    sky: "bg-sky-500/15 text-sky-300 hover:bg-sky-500/25",
    emerald: "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25",
    amber: "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25",
    rose: "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25",
    slate: "bg-slate-500/15 text-slate-200 hover:bg-slate-500/25",
    violet: "bg-violet-500/15 text-violet-300 hover:bg-violet-500/25",
    roseSoft: "bg-rose-950/40 text-rose-200 hover:bg-rose-950/60",
  } as const;

  return `rounded-xl px-3 py-2 text-sm font-black transition ${map[tone]}`;
}

