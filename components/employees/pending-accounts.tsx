import EmptyState from "@/components/feedback/empty-state";
import { getEmployeeStatusTone } from "@/lib/employees";
import type { EmployeeRecord } from "@/types/employee";

interface PendingAccountsProps {
  employees: EmployeeRecord[];
  onApprove: (employee: EmployeeRecord) => void;
  onReject: (employee: EmployeeRecord) => void;
  onSuspend: (employee: EmployeeRecord) => void;
  canApproveAccounts?: boolean;
}

export default function PendingAccounts({
  employees,
  onApprove,
  onReject,
  onSuspend,
  canApproveAccounts = true,
}: PendingAccountsProps) {
  const pending = employees.filter(
    (employee) =>
      employee.accountStatus === "بانتظار موافقة مدير النظام" ||
      employee.accountStatus === "بانتظار التحقق" ||
      employee.accountStatus === "جديد",
  );

  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-[var(--accent)]">الحسابات المعلقة</p>
        <h2 className="text-2xl font-black">المراجعة قبل التفعيل</h2>
        <p className="text-[var(--text-muted)]">
          هذه الحسابات لم تصل بعد إلى حالة نشطة، ويمكن اعتمادها أو تعليقها أو رفضها من هنا.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {pending.length ? (
          pending.map((employee) => (
            <div
              key={employee.id}
              className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-3xl border border-[var(--border-color)] bg-[var(--surface-3)] text-xs font-black text-[var(--text-muted)]"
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
                    {employee.profileImageUrl ? "" : "موظف"}
                  </div>
                  <div>
                    <h3 className="text-lg font-black">{employee.name}</h3>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      {employee.employeeNumber} - {employee.role} - {employee.branch}
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-muted)]">
                      الجوال: {employee.phone} | القسم: {employee.department}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${getEmployeeStatusTone(
                    employee.accountStatus,
                  )}`}
                >
                  {employee.accountStatus}
                </span>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <InfoPill label="توثيق الجوال" value={employee.phoneVerified ? "مكتمل" : "غير مكتمل"} />
                <InfoPill
                  label="أول دخول"
                  value={employee.firstLoginCompleted ? "اكتمل" : "ينتظر الاستكمال"}
                />
                <InfoPill
                  label="كلمة المرور"
                  value={employee.mustChangePassword ? "يجب التغيير" : "محدثة"}
                />
              </div>

              {employee.notes || employee.approvalNotes ? (
                <div className="mt-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-4 text-sm leading-7 text-[var(--text-muted)]">
                  {employee.notes ? <p>ملاحظات: {employee.notes}</p> : null}
                  {employee.approvalNotes ? <p>ملاحظات الاعتماد: {employee.approvalNotes}</p> : null}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {canApproveAccounts ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onApprove(employee)}
                      className="rounded-xl bg-emerald-500/15 px-3 py-2 text-sm font-black text-emerald-300 transition hover:bg-emerald-500/25"
                    >
                      اعتماد الحساب
                    </button>
                    <button
                      type="button"
                      onClick={() => onSuspend(employee)}
                      className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm font-black text-amber-300 transition hover:bg-amber-500/25"
                    >
                      تعليق الحساب
                    </button>
                    <button
                      type="button"
                      onClick={() => onReject(employee)}
                      className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-black text-rose-300 transition hover:bg-rose-500/25"
                    >
                      رفض الحساب
                    </button>
                  </>
                ) : (
                  <span className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-1)] px-3 py-2 text-sm text-[var(--text-muted)]">
                    للعرض فقط حسب الصلاحية الحالية
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <EmptyState
            title="لا توجد حسابات معلقة"
            description="كل الحسابات الحالية إما نشطة أو لا توجد طلبات جديدة بانتظار المراجعة."
          />
        )}
      </div>
    </section>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-1)] p-3">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 font-black">{value}</p>
    </div>
  );
}
