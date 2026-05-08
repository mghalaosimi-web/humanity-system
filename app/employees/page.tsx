"use client";

import { useMemo, useState } from "react";
import AttachmentsManager from "@/components/attachments/attachments-manager";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import EmployeeForm from "@/components/employees/employee-form";
import EmployeesStats from "@/components/employees/employees-stats";
import EmployeesTable from "@/components/employees/employees-table";
import PendingAccounts from "@/components/employees/pending-accounts";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import { useAttachmentsData } from "@/hooks/use-attachments-data";
import { useAuditLog } from "@/hooks/use-audit-log";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import { useUsersData } from "@/hooks/use-system-data";
import { addAuditEntry } from "@/lib/audit";
import { filterEmployees } from "@/lib/employees";
import { logoutSession, sendVerificationCode } from "@/lib/api-client";
import {
  EMPTY_EMPLOYEE_FORM,
  type EmployeeFormValues,
  type EmployeeRecord,
} from "@/types/employee";
import { SECTION_LABELS, canUserPerform, getEffectivePermissions } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import {
  ACCOUNT_STATUSES,
  APP_SECTIONS,
  type AccountStatus,
  type EmployeePermissionRecord,
  USER_ROLES,
} from "@/types/auth";

const managedSections = APP_SECTIONS.filter((section) => section !== "dashboard");

export default function EmployeesPage() {
  const { user: actor } = useCurrentUser();
  const toast = useToast();
  const { entries: auditEntries } = useAuditLog();
  const { records: employeeAttachments } = useAttachmentsData("employee");
  const {
    records: employees,
    isReady,
    createRecord,
    updateRecord,
    deleteRecord,
  } = useUsersData();

  const [form, setForm] = useState<EmployeeFormValues>(EMPTY_EMPLOYEE_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "all">("all");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPasswordReset, setPendingPasswordReset] = useState<EmployeeRecord | null>(null);
  const [pendingDeleteEmployee, setPendingDeleteEmployee] = useState<EmployeeRecord | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const filteredEmployees = useMemo(
    () =>
      filterEmployees(employees, debouncedSearch).filter((employee) =>
        statusFilter === "all" ? true : employee.accountStatus === statusFilter,
      ),
    [employees, debouncedSearch, statusFilter],
  );
  const employeesPagination = usePagination(filteredEmployees, 10);

  const attachmentCounts = useMemo(() => {
    const attachments = Array.isArray(employeeAttachments) ? employeeAttachments : [];
    return attachments.reduce<Record<number, number>>((accumulator, attachment) => {
      accumulator[attachment.entityId] = (accumulator[attachment.entityId] ?? 0) + 1;
      return accumulator;
    }, {});
  }, [employeeAttachments]);

  const canCreateEmployees = !!actor && canUserPerform(actor, "employees", "create");
  const canEditEmployees = !!actor && canUserPerform(actor, "employees", "update");
  const canDeleteEmployees = !!actor && canUserPerform(actor, "employees", "delete");
  const canApproveEmployees = !!actor && canUserPerform(actor, "employees", "approve");

  const recentEmployeeAudit = auditEntries
    .filter((entry) => entry.module === "إدارة الموظفين")
    .slice(0, 6);

  const onChange = (field: keyof EmployeeFormValues, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const buildPermissionOverrides = (role: EmployeeRecord["role"]): EmployeePermissionRecord[] =>
    Object.entries(getEffectivePermissions(role)).map(([module, access], index) => ({
      id: index + 1,
      userId: 0,
      module: module as EmployeePermissionRecord["module"],
      canRead: access.read,
      canCreate: access.create,
      canUpdate: access.update,
      canDelete: access.delete,
      canApprove: access.approve,
      canExport: access.export,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

  const resetForm = () => {
    setForm(EMPTY_EMPLOYEE_FORM);
    setEditingId(null);
  };

  const saveEmployee = async () => {
    if ((!editingId && !canCreateEmployees) || (editingId && !canEditEmployees)) {
      toast.error("لا تملك صلاحية تنفيذية", "هذه العملية متاحة لمدير النظام أو من يملك صلاحيتها فقط.");
      return;
    }

    if (!form.name.trim() || !form.phone.trim() || !form.branch.trim() || !form.department.trim()) {
      toast.error("بيانات الموظف ناقصة", "أدخل الاسم والجوال والفرع والقسم قبل الحفظ.");
      return;
    }

    if (!editingId && (!form.username.trim() || !form.password.trim())) {
      toast.error("بيانات الدخول مطلوبة", "حدد اسم المستخدم وكلمة المرور الأولية عند إنشاء الموظف.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingId !== null) {
        const current = employees.find((item) => item.id === editingId);
        if (!current) {
          throw new Error("تعذر العثور على الموظف المطلوب تعديله.");
        }

        await updateRecord(editingId, {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          role: form.role,
          jobTitle: form.jobTitle.trim(),
          branch: form.branch.trim(),
          department: form.department.trim(),
          employmentStatus: form.employmentStatus,
          accountStatus: form.accountStatus,
          approvalNotes: form.approvalNotes.trim(),
          notes: form.notes.trim(),
          profileImageUrl: form.profileImageUrl,
          permissions: current.permissions ?? buildPermissionOverrides(form.role),
          phoneVerified: current.phoneVerified,
          firstLoginCompleted: current.firstLoginCompleted,
          mustChangePassword: current.mustChangePassword,
          password: form.password.trim() || undefined,
        });

        addAuditEntry({
          action: "تعديل",
          module: "إدارة الموظفين",
          actor,
          entityId: editingId,
          entityName: form.name.trim(),
          details: "تعديل بيانات موظف من وحدة الموظفين والحسابات.",
        });
        toast.success("تم تحديث الموظف", `تم حفظ تعديلات ${form.name.trim()} بنجاح.`);
      } else {
        const created = await createRecord({
          name: form.name.trim(),
          username: form.username.trim(),
          password: form.password.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          role: form.role,
          jobTitle: form.jobTitle.trim(),
          branch: form.branch.trim(),
          department: form.department.trim(),
          employmentStatus: form.employmentStatus,
          accountStatus: form.accountStatus,
          approvalNotes: form.approvalNotes.trim(),
          notes: form.notes.trim(),
          profileImageUrl: form.profileImageUrl,
          permissions: buildPermissionOverrides(form.role),
          phoneVerified: false,
          firstLoginCompleted: false,
          mustChangePassword: true,
        });

        addAuditEntry({
          action: "إضافة",
          module: "إدارة الموظفين",
          actor,
          entityId: created.id,
          entityName: created.name,
          details: "إضافة موظف جديد إلى دورة التفعيل الأولي والاعتماد الإداري.",
        });
        toast.success("تمت إضافة الموظف", `تم إنشاء ${created.name} وإدخاله في دورة الاعتماد.`);
      }

      resetForm();
    } catch (error) {
      toast.error(
        "تعذر حفظ الموظف",
        error instanceof Error ? error.message : "حدث خطأ أثناء حفظ الموظف.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditing = (employee: EmployeeRecord) => {
    setEditingId(employee.id);
    setForm({
      name: employee.name,
      username: employee.username,
      password: "",
      phone: employee.phone,
      email: employee.email ?? "",
      role: employee.role,
      jobTitle: employee.jobTitle ?? "",
      branch: employee.branch,
      department: employee.department,
      employmentStatus: employee.employmentStatus,
      accountStatus: employee.accountStatus,
      approvalNotes: employee.approvalNotes ?? "",
      notes: employee.notes ?? "",
      profileImageUrl: employee.profileImageUrl ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const setEmployeeStatus = async (
    employee: EmployeeRecord,
    accountStatus: AccountStatus,
    fallbackNote: string,
  ) => {
    if (!canApproveEmployees) {
      toast.error("لا تملك صلاحية الاعتماد", "اعتماد الحسابات متاح للمخول فقط.");
      return;
    }

    if (
      accountStatus === ACCOUNT_STATUSES[3] &&
      (!employee.phoneVerified || !employee.firstLoginCompleted || employee.mustChangePassword)
    ) {
      toast.error(
        "لا يمكن اعتماد الحساب بعد",
        "يجب أن يكمل الموظف التحقق من الجوال واستكمال البيانات وتغيير كلمة المرور أولًا.",
      );
      return;
    }

    try {
      await updateRecord(employee.id, {
        name: employee.name,
        phone: employee.phone,
        email: employee.email ?? "",
        role: employee.role,
        jobTitle: employee.jobTitle ?? "",
        branch: employee.branch,
        department: employee.department,
        employmentStatus: employee.employmentStatus,
        accountStatus,
        approvalNotes: employee.approvalNotes || fallbackNote,
        notes: employee.notes ?? "",
        profileImageUrl: employee.profileImageUrl ?? "",
        permissions: employee.permissions ?? buildPermissionOverrides(employee.role),
        phoneVerified: employee.phoneVerified,
        firstLoginCompleted: employee.firstLoginCompleted,
        mustChangePassword: employee.mustChangePassword,
      });

      addAuditEntry({
        action: "تعديل",
        module: "إدارة الموظفين",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: `تغيير حالة الحساب إلى ${accountStatus}.`,
      });

      if (actor?.id === employee.id && accountStatus !== ACCOUNT_STATUSES[3]) {
        await logoutSession();
      }

      toast.success("تم تحديث الحالة", `تم تغيير حالة ${employee.name} إلى ${accountStatus}.`);
    } catch (error) {
      toast.error(
        "تعذر تحديث حالة الحساب",
        error instanceof Error ? error.message : "حدث خطأ أثناء تحديث الحالة.",
      );
    }
  };

  const resendCode = async (employee: EmployeeRecord) => {
    if (!canEditEmployees) {
      toast.error("لا تملك صلاحية التعديل", "إعادة إرسال رمز التحقق متاحة للمخول فقط.");
      return;
    }

    try {
      const response = await sendVerificationCode(employee.id);
      addAuditEntry({
        action: "تعديل",
        module: "إدارة الموظفين",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "إعادة إرسال رمز التحقق للموظف.",
      });
      toast.success(
        "تمت إعادة إرسال الرمز",
        response.devCode
          ? `رمز الاختبار الحالي لـ ${employee.name}: ${response.devCode}`
          : `تم تجهيز رمز تحقق جديد للموظف ${employee.name}.`,
      );
    } catch (error) {
      toast.error(
        "تعذر إعادة إرسال الرمز",
        error instanceof Error ? error.message : "حدث خطأ أثناء تجهيز رمز التحقق.",
      );
    }
  };

  const requestPasswordReset = (employee: EmployeeRecord) => {
    setPendingPasswordReset(employee);
  };

  const resetPassword = async (employee: EmployeeRecord) => {
    if (!canEditEmployees) {
      toast.error("لا تملك صلاحية التعديل", "إعادة تعيين كلمة المرور متاحة للمخول فقط.");
      return;
    }


    try {
      await updateRecord(employee.id, {
        name: employee.name,
        phone: employee.phone,
        email: employee.email ?? "",
        role: employee.role,
        jobTitle: employee.jobTitle ?? "",
        branch: employee.branch,
        department: employee.department,
        employmentStatus: employee.employmentStatus,
        accountStatus: employee.accountStatus,
        approvalNotes: employee.approvalNotes ?? "",
        notes: employee.notes ?? "",
        profileImageUrl: employee.profileImageUrl ?? "",
        permissions: employee.permissions ?? buildPermissionOverrides(employee.role),
        phoneVerified: employee.phoneVerified,
        firstLoginCompleted: employee.firstLoginCompleted,
        mustChangePassword: true,
        password: "123456",
      });

      addAuditEntry({
        action: "تعديل",
        module: "إدارة الموظفين",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "إعادة تعيين كلمة المرور وإجبار الموظف على التغيير عند أول دخول لاحق.",
      });
      setPendingPasswordReset(null);
      toast.success("تمت إعادة التعيين", `تم تعيين كلمة مرور مؤقتة للموظف ${employee.name}.`);
    } catch (error) {
      toast.error(
        "تعذر إعادة تعيين كلمة المرور",
        error instanceof Error ? error.message : "حدث خطأ أثناء التحديث.",
      );
    }
  };

  const requestRemoveEmployee = (employee: EmployeeRecord) => {
    setPendingDeleteEmployee(employee);
  };

  const removeEmployee = async (employee: EmployeeRecord) => {
    if (!canDeleteEmployees) {
      toast.error("لا تملك صلاحية الحذف", "حذف الموظفين متاح لمدير النظام فقط.");
      return;
    }

    if (actor?.id === employee.id) {
      toast.error("لا يمكن حذف الحساب الحالي", "بدّل إلى حساب آخر إذا كنت تريد حذف هذا الموظف.");
      return;
    }


    try {
      await deleteRecord(employee.id);
      addAuditEntry({
        action: "حذف",
        module: "إدارة الموظفين",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "حذف موظف من النظام بعد تأكيد إداري.",
      });
      setPendingDeleteEmployee(null);
      toast.success("تم حذف الموظف", `تم حذف ${employee.name} من السجل.`);
      if (editingId === employee.id) {
        resetForm();
      }
    } catch (error) {
      toast.error(
        "تعذر حذف الموظف",
        error instanceof Error ? error.message : "حدث خطأ أثناء الحذف.",
      );
    }
  };

  return (
    <ProtectedPage section="employees">
      <div className="page-shell">
        <div className="space-y-8">
          <section className="hero-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">وحدة الموظفين والحسابات</p>
            <h1 className="mt-2 text-3xl font-black">إدارة الموظفين والتفعيل والاعتماد</h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              وحدة مستقلة لإدارة الموظفين والحسابات بشكل واقعي: إنشاء موظف، متابعة أول دخول،
              التحقق من رقم الجوال، اعتماد المدير، وتعطيل أو رفض الحسابات عند الحاجة.
            </p>
          </section>

          <EmployeesStats employees={employees} />

          {!isReady ? <LoadingBlock label="جارٍ تحميل بيانات الموظفين..." /> : null}

          <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <EmployeeForm
              form={form}
              editingId={editingId}
              isSubmitting={isSubmitting}
              readOnly={!canCreateEmployees && !canEditEmployees}
              onChange={onChange}
              onSave={saveEmployee}
              onReset={resetForm}
            />

            <section className="glass-panel rounded-[2rem] p-6">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">الصلاحيات والإدارة</p>
                <h2 className="mt-2 text-2xl font-black">من يملك ماذا داخل النظام؟</h2>
                <p className="mt-2 leading-7 text-[var(--text-muted)]">
                  يظهر هذا الجدول الصلاحيات العامة لكل دور، مع تركيز خاص على من يستطيع إدارة الموظفين والحسابات.
                </p>
              </div>

              <div className="mt-6 overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
                <table className="w-full min-w-[980px] text-right">
                  <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-4">الدور</th>
                      {managedSections.map((section) => (
                        <th key={section} className="px-4 py-4">
                          {SECTION_LABELS[section]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {USER_ROLES.map((role) => (
                      <tr key={role} className="border-t border-[var(--border-color)]">
                        <td className="px-4 py-4 font-black">{role}</td>
                        {managedSections.map((section) => {
                          const allowed = getEffectivePermissions(role)[section].read;
                          return (
                            <td key={section} className="px-4 py-4">
                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${
                                  allowed
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                    : "border-slate-500/20 bg-slate-500/10 text-[var(--text-muted)]"
                                }`}
                              >
                                {allowed ? "مسموح" : "محجوب"}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <InfoCard
                  title="منشئو الموظفين"
                  value="مالك النظام ومدير النظام فقط"
                />
                <InfoCard
                  title="اعتماد وتعطيل الحسابات"
                  value="يتم من نفس الأدوار الإدارية العليا مع تسجيل العملية في السجل."
                />
                <InfoCard
                  title="منع الدخول غير المعتمد"
                  value="الحساب غير النشط أو الموقوف أو المرفوض لا يدخل للنظام."
                />
                <InfoCard
                  title="سجل نشاط مختصر"
                  value="كل اعتماد أو رفض أو إعادة إرسال أو حذف يُسجل في Audit Log."
                />
              </div>
            </section>
          </div>

          <PendingAccounts
            employees={employees}
            canApproveAccounts={canApproveEmployees}
            onApprove={(employee) => void setEmployeeStatus(employee, ACCOUNT_STATUSES[3], "تم اعتماد الحساب إداريًا.")}
            onReject={(employee) =>
              void setEmployeeStatus(employee, ACCOUNT_STATUSES[4], "تم رفض الحساب حتى استكمال المتطلبات.")
            }
            onSuspend={(employee) =>
              void setEmployeeStatus(employee, ACCOUNT_STATUSES[5], "تم تعليق الحساب إداريًا.")
            }
          />

          <AttachmentsManager
            entityType="employee"
            title="رفع صور ووثائق الموظفين"
            description="أرفق صورة الموظف، الهوية، ملفات تعريفية، أو مستندات إدارية بصيغة JPG وPNG وPDF مع إمكانية المعاينة والتنزيل والحذف."
            targets={employees.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.employeeNumber} - ${item.role} - ${item.branch}`,
            }))}
          />

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">سجل الموظفين</p>
                <h2 className="text-2xl font-black">بحث، متابعة، وإجراءات إدارية</h2>
              </div>
              <div className="w-full lg:max-w-md">
                <label className="mb-2 block text-sm font-bold">بحث سريع</label>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ابحث بالاسم أو اسم المستخدم أو الجوال أو الدور"
                  className="field-control"
                />
              </div>
              <div className="w-full lg:max-w-xs">
                <label className="mb-2 block text-sm font-bold">حالة الحساب</label>
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as AccountStatus | "all")
                  }
                  className="field-control"
                >
                  <option value="all">كل الحالات</option>
                  {ACCOUNT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6">
              {isReady && filteredEmployees.length === 0 ? (
                <EmptyState
                  title="لا توجد نتائج للموظفين"
                  description="جرّب كلمة بحث مختلفة أو أضف موظفًا جديدًا ليظهر في الجدول."
                />
              ) : (
                <EmployeesTable
                  employees={employeesPagination.paginatedItems}
                  attachmentCounts={attachmentCounts}
                  canEdit={canEditEmployees}
                  canApproveAccounts={canApproveEmployees}
                  canDelete={canDeleteEmployees}
                  onEdit={startEditing}
                  onApprove={(employee) =>
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[3], "تم اعتماد الحساب إداريًا.")
                  }
                  onSuspend={(employee) =>
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[5], "تم تعطيل الحساب إداريًا.")
                  }
                  onReject={(employee) =>
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[4], "تم رفض الحساب حتى استكمال المتطلبات.")
                  }
                  onResendCode={(employee) => void resendCode(employee)}
                  onResetPassword={requestPasswordReset}
                  onDelete={requestRemoveEmployee}
                />
              )}
              <PaginationControls
                page={employeesPagination.page}
                totalPages={employeesPagination.totalPages}
                totalItems={employeesPagination.totalItems}
                rangeStart={employeesPagination.rangeStart}
                rangeEnd={employeesPagination.rangeEnd}
                onPageChange={employeesPagination.setPage}
                onNext={employeesPagination.nextPage}
                onPrevious={employeesPagination.previousPage}
              />
            </div>
          </section>

          <section className="glass-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">سجل نشاط مختصر</p>
            <h2 className="mt-2 text-2xl font-black">آخر العمليات على الموظفين</h2>

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {recentEmployeeAudit.length ? (
                recentEmployeeAudit.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                  >
                    <p className="text-sm font-black">{entry.action}</p>
                    <p className="mt-2 font-bold">{entry.entityName ?? "سجل موظف"}</p>
                    <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">{entry.details}</p>
                    <p className="mt-3 text-xs text-[var(--text-muted)]">
                      {new Date(entry.createdAt).toLocaleString("ar-YE")}
                    </p>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="لا توجد عمليات موظفين بعد"
                  description="ستظهر هنا عمليات الاعتماد والتعديل وإعادة التفعيل والحذف."
                />
              )}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingPasswordReset !== null}
        title="تأكيد إعادة تعيين كلمة المرور"
        description={
          pendingPasswordReset
            ? `سيتم تعيين كلمة مرور مؤقتة للموظف ${pendingPasswordReset.name} مع طلب تغييرها عند أول دخول.`
            : ""
        }
        confirmLabel="إعادة التعيين"
        cancelLabel="إلغاء"
        tone="primary"
        onCancel={() => setPendingPasswordReset(null)}
        onConfirm={() => void (pendingPasswordReset ? resetPassword(pendingPasswordReset) : Promise.resolve())}
      />
      <ConfirmDialog
        open={pendingDeleteEmployee !== null}
        title="تأكيد حذف الموظف"
        description={
          pendingDeleteEmployee
            ? `سيتم حذف حساب ${pendingDeleteEmployee.name} نهائيًا من السجل بعد التأكيد.`
            : ""
        }
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        tone="danger"
        onCancel={() => setPendingDeleteEmployee(null)}
        onConfirm={() => void (pendingDeleteEmployee ? removeEmployee(pendingDeleteEmployee) : Promise.resolve())}
      />
    </ProtectedPage>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--text-muted)]">{title}</p>
      <p className="mt-2 font-black leading-7">{value}</p>
    </div>
  );
}

