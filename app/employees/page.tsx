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
    .filter((entry) => entry.module === "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†")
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
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© طھظ†ظپظٹط°ظٹط©", "ظ‡ط°ظ‡ ط§ظ„ط¹ظ…ظ„ظٹط© ظ…طھط§ط­ط© ظ„ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ط£ظˆ ظ…ظ† ظٹظ…ظ„ظƒ طµظ„ط§ط­ظٹطھظ‡ط§ ظپظ‚ط·.");
      return;
    }

    if (!form.name.trim() || !form.phone.trim() || !form.branch.trim() || !form.department.trim()) {
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ظˆط¸ظپ ظ†ط§ظ‚طµط©", "ط£ط¯ط®ظ„ ط§ظ„ط§ط³ظ… ظˆط§ظ„ط¬ظˆط§ظ„ ظˆط§ظ„ظپط±ط¹ ظˆط§ظ„ظ‚ط³ظ… ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸.");
      return;
    }

    if (!editingId && (!form.username.trim() || !form.password.trim())) {
      toast.error("ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¯ط®ظˆظ„ ظ…ط·ظ„ظˆط¨ط©", "ط­ط¯ط¯ ط§ط³ظ… ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط§ظ„ط£ظˆظ„ظٹط© ط¹ظ†ط¯ ط¥ظ†ط´ط§ط، ط§ظ„ظ…ظˆط¸ظپ.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingId !== null) {
        const current = employees.find((item) => item.id === editingId);
        if (!current) {
          throw new Error("طھط¹ط°ط± ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط§ظ„ظ…ظˆط¸ظپ ط§ظ„ظ…ط·ظ„ظˆط¨ طھط¹ط¯ظٹظ„ظ‡.");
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
          action: "طھط¹ط¯ظٹظ„",
          module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
          actor,
          entityId: editingId,
          entityName: form.name.trim(),
          details: "طھط¹ط¯ظٹظ„ ط¨ظٹط§ظ†ط§طھ ظ…ظˆط¸ظپ ظ…ظ† ظˆط­ط¯ط© ط§ظ„ظ…ظˆط¸ظپظٹظ† ظˆط§ظ„ط­ط³ط§ط¨ط§طھ.",
        });
        toast.success("طھظ… طھط­ط¯ظٹط« ط§ظ„ظ…ظˆط¸ظپ", `طھظ… ط­ظپط¸ طھط¹ط¯ظٹظ„ط§طھ ${form.name.trim()} ط¨ظ†ط¬ط§ط­.`);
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
          action: "ط¥ط¶ط§ظپط©",
          module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
          actor,
          entityId: created.id,
          entityName: created.name,
          details: "ط¥ط¶ط§ظپط© ظ…ظˆط¸ظپ ط¬ط¯ظٹط¯ ط¥ظ„ظ‰ ط¯ظˆط±ط© ط§ظ„طھظپط¹ظٹظ„ ط§ظ„ط£ظˆظ„ظٹ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¥ط¯ط§ط±ظٹ.",
        });
        toast.success("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ظ…ظˆط¸ظپ", `طھظ… ط¥ظ†ط´ط§ط، ${created.name} ظˆط¥ط¯ط®ط§ظ„ظ‡ ظپظٹ ط¯ظˆط±ط© ط§ظ„ط§ط¹طھظ…ط§ط¯.`);
      }

      resetForm();
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± ط­ظپط¸ ط§ظ„ظ…ظˆط¸ظپ",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط­ظپط¸ ط§ظ„ظ…ظˆط¸ظپ.",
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
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط§ط¹طھظ…ط§ط¯", "ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط³ط§ط¨ط§طھ ظ…طھط§ط­ ظ„ظ„ظ…ط®ظˆظ„ ظپظ‚ط·.");
      return;
    }

    if (
      accountStatus === ACCOUNT_STATUSES[3] &&
      (!employee.phoneVerified || !employee.firstLoginCompleted || employee.mustChangePassword)
    ) {
      toast.error(
        "ظ„ط§ ظٹظ…ظƒظ† ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط³ط§ط¨ ط¨ط¹ط¯",
        "ظٹط¬ط¨ ط£ظ† ظٹظƒظ…ظ„ ط§ظ„ظ…ظˆط¸ظپ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¬ظˆط§ظ„ ظˆط§ط³طھظƒظ…ط§ظ„ ط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆطھط؛ظٹظٹط± ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط£ظˆظ„ظ‹ط§.",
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
        action: "طھط¹ط¯ظٹظ„",
        module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: `طھط؛ظٹظٹط± ط­ط§ظ„ط© ط§ظ„ط­ط³ط§ط¨ ط¥ظ„ظ‰ ${accountStatus}.`,
      });

      if (actor?.id === employee.id && accountStatus !== ACCOUNT_STATUSES[3]) {
        await logoutSession();
      }

      toast.success("طھظ… طھط­ط¯ظٹط« ط§ظ„ط­ط§ظ„ط©", `طھظ… طھط؛ظٹظٹط± ط­ط§ظ„ط© ${employee.name} ط¥ظ„ظ‰ ${accountStatus}.`);
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± طھط­ط¯ظٹط« ط­ط§ظ„ط© ط§ظ„ط­ط³ط§ط¨",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، طھط­ط¯ظٹط« ط§ظ„ط­ط§ظ„ط©.",
      );
    }
  };

  const resendCode = async (employee: EmployeeRecord) => {
    if (!canEditEmployees) {
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„طھط¹ط¯ظٹظ„", "ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط±ظ…ط² ط§ظ„طھط­ظ‚ظ‚ ظ…طھط§ط­ط© ظ„ظ„ظ…ط®ظˆظ„ ظپظ‚ط·.");
      return;
    }

    try {
      const response = await sendVerificationCode(employee.id);
      addAuditEntry({
        action: "طھط¹ط¯ظٹظ„",
        module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط±ظ…ط² ط§ظ„طھط­ظ‚ظ‚ ظ„ظ„ظ…ظˆط¸ظپ.",
      });
      toast.success(
        "طھظ…طھ ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط§ظ„ط±ظ…ط²",
        response.devCode
          ? `ط±ظ…ط² ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط­ط§ظ„ظٹ ظ„ظ€ ${employee.name}: ${response.devCode}`
          : `طھظ… طھط¬ظ‡ظٹط² ط±ظ…ط² طھط­ظ‚ظ‚ ط¬ط¯ظٹط¯ ظ„ظ„ظ…ظˆط¸ظپ ${employee.name}.`,
      );
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط§ظ„ط±ظ…ط²",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، طھط¬ظ‡ظٹط² ط±ظ…ط² ط§ظ„طھط­ظ‚ظ‚.",
      );
    }
  };

  const requestPasswordReset = (employee: EmployeeRecord) => {
    setPendingPasswordReset(employee);
  };

  const resetPassword = async (employee: EmployeeRecord) => {
    if (!canEditEmployees) {
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„طھط¹ط¯ظٹظ„", "ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظ…طھط§ط­ط© ظ„ظ„ظ…ط®ظˆظ„ ظپظ‚ط·.");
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
        action: "طھط¹ط¯ظٹظ„",
        module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆط¥ط¬ط¨ط§ط± ط§ظ„ظ…ظˆط¸ظپ ط¹ظ„ظ‰ ط§ظ„طھط؛ظٹظٹط± ط¹ظ†ط¯ ط£ظˆظ„ ط¯ط®ظˆظ„ ظ„ط§ط­ظ‚.",
      });
      setPendingPasswordReset(null);
      toast.success("طھظ…طھ ط¥ط¹ط§ط¯ط© ط§ظ„طھط¹ظٹظٹظ†", `طھظ… طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ظ…ط±ظˆط± ظ…ط¤ظ‚طھط© ظ„ظ„ظ…ظˆط¸ظپ ${employee.name}.`);
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط§ظ„طھط­ط¯ظٹط«.",
      );
    }
  };

  const requestRemoveEmployee = (employee: EmployeeRecord) => {
    setPendingDeleteEmployee(employee);
  };

  const removeEmployee = async (employee: EmployeeRecord) => {
    if (!canDeleteEmployees) {
      toast.error("ظ„ط§ طھظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط­ط°ظپ", "ط­ط°ظپ ط§ظ„ظ…ظˆط¸ظپظٹظ† ظ…طھط§ط­ ظ„ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظپظ‚ط·.");
      return;
    }

    if (actor?.id === employee.id) {
      toast.error("ظ„ط§ ظٹظ…ظƒظ† ط­ط°ظپ ط§ظ„ط­ط³ط§ط¨ ط§ظ„ط­ط§ظ„ظٹ", "ط¨ط¯ظ‘ظ„ ط¥ظ„ظ‰ ط­ط³ط§ط¨ ط¢ط®ط± ط¥ط°ط§ ظƒظ†طھ طھط±ظٹط¯ ط­ط°ظپ ظ‡ط°ط§ ط§ظ„ظ…ظˆط¸ظپ.");
      return;
    }


    try {
      await deleteRecord(employee.id);
      addAuditEntry({
        action: "ط­ط°ظپ",
        module: "ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ†",
        actor,
        entityId: employee.id,
        entityName: employee.name,
        details: "ط­ط°ظپ ظ…ظˆط¸ظپ ظ…ظ† ط§ظ„ظ†ط¸ط§ظ… ط¨ط¹ط¯ طھط£ظƒظٹط¯ ط¥ط¯ط§ط±ظٹ.",
      });
      setPendingDeleteEmployee(null);
      toast.success("طھظ… ط­ط°ظپ ط§ظ„ظ…ظˆط¸ظپ", `طھظ… ط­ط°ظپ ${employee.name} ظ…ظ† ط§ظ„ط³ط¬ظ„.`);
      if (editingId === employee.id) {
        resetForm();
      }
    } catch (error) {
      toast.error(
        "طھط¹ط°ط± ط­ط°ظپ ط§ظ„ظ…ظˆط¸ظپ",
        error instanceof Error ? error.message : "ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط§ظ„ط­ط°ظپ.",
      );
    }
  };

  return (
    <ProtectedPage section="employees">
      <div className="page-shell">
        <div className="space-y-8">
          <section className="hero-panel rounded-[2rem] p-6">
            <p className="text-sm font-bold text-[var(--accent)]">ظˆط­ط¯ط© ط§ظ„ظ…ظˆط¸ظپظٹظ† ظˆط§ظ„ط­ط³ط§ط¨ط§طھ</p>
            <h1 className="mt-2 text-3xl font-black">ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ† ظˆط§ظ„طھظپط¹ظٹظ„ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯</h1>
            <p className="mt-3 max-w-4xl leading-8 text-[var(--text-muted)]">
              ظˆط­ط¯ط© ظ…ط³طھظ‚ظ„ط© ظ„ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ† ظˆط§ظ„ط­ط³ط§ط¨ط§طھ ط¨ط´ظƒظ„ ظˆط§ظ‚ط¹ظٹ: ط¥ظ†ط´ط§ط، ظ…ظˆط¸ظپطŒ ظ…طھط§ط¨ط¹ط© ط£ظˆظ„ ط¯ط®ظˆظ„طŒ
              ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط±ظ‚ظ… ط§ظ„ط¬ظˆط§ظ„طŒ ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط¯ظٹط±طŒ ظˆطھط¹ط·ظٹظ„ ط£ظˆ ط±ظپط¶ ط§ظ„ط­ط³ط§ط¨ط§طھ ط¹ظ†ط¯ ط§ظ„ط­ط§ط¬ط©.
            </p>
          </section>

          <EmployeesStats employees={employees} />

          {!isReady ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ظˆط¸ظپظٹظ†..." /> : null}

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
                <p className="text-sm font-bold text-[var(--accent)]">ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„ط¥ط¯ط§ط±ط©</p>
                <h2 className="mt-2 text-2xl font-black">ظ…ظ† ظٹظ…ظ„ظƒ ظ…ط§ط°ط§ ط¯ط§ط®ظ„ ط§ظ„ظ†ط¸ط§ظ…طں</h2>
                <p className="mt-2 leading-7 text-[var(--text-muted)]">
                  ظٹط¸ظ‡ط± ظ‡ط°ط§ ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط§ظ„ط¹ط§ظ…ط© ظ„ظƒظ„ ط¯ظˆط±طŒ ظ…ط¹ طھط±ظƒظٹط² ط®ط§طµ ط¹ظ„ظ‰ ظ…ظ† ظٹط³طھط·ظٹط¹ ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظˆط¸ظپظٹظ† ظˆط§ظ„ط­ط³ط§ط¨ط§طھ.
                </p>
              </div>

              <div className="mt-6 overflow-x-auto rounded-[1.75rem] border border-[var(--border-color)]">
                <table className="w-full min-w-[980px] text-right">
                  <thead className="bg-[var(--surface-3)] text-sm text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-4">ط§ظ„ط¯ظˆط±</th>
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
                                {allowed ? "ظ…ط³ظ…ظˆط­" : "ظ…ط­ط¬ظˆط¨"}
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
                  title="ظ…ظ†ط´ط¦ظˆ ط§ظ„ظ…ظˆط¸ظپظٹظ†"
                  value="ظ…ط§ظ„ظƒ ط§ظ„ظ†ط¸ط§ظ… ظˆظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظپظ‚ط·"
                />
                <InfoCard
                  title="ط§ط¹طھظ…ط§ط¯ ظˆطھط¹ط·ظٹظ„ ط§ظ„ط­ط³ط§ط¨ط§طھ"
                  value="ظٹطھظ… ظ…ظ† ظ†ظپط³ ط§ظ„ط£ط¯ظˆط§ط± ط§ظ„ط¥ط¯ط§ط±ظٹط© ط§ظ„ط¹ظ„ظٹط§ ظ…ط¹ طھط³ط¬ظٹظ„ ط§ظ„ط¹ظ…ظ„ظٹط© ظپظٹ ط§ظ„ط³ط¬ظ„."
                />
                <InfoCard
                  title="ظ…ظ†ط¹ ط§ظ„ط¯ط®ظˆظ„ ط؛ظٹط± ط§ظ„ظ…ط¹طھظ…ط¯"
                  value="ط§ظ„ط­ط³ط§ط¨ ط؛ظٹط± ط§ظ„ظ†ط´ط· ط£ظˆ ط§ظ„ظ…ظˆظ‚ظˆظپ ط£ظˆ ط§ظ„ظ…ط±ظپظˆط¶ ظ„ط§ ظٹط¯ط®ظ„ ظ„ظ„ظ†ط¸ط§ظ…."
                />
                <InfoCard
                  title="ط³ط¬ظ„ ظ†ط´ط§ط· ظ…ط®طھطµط±"
                  value="ظƒظ„ ط§ط¹طھظ…ط§ط¯ ط£ظˆ ط±ظپط¶ ط£ظˆ ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط£ظˆ ط­ط°ظپ ظٹظڈط³ط¬ظ„ ظپظٹ Audit Log."
                />
              </div>
            </section>
          </div>

          <PendingAccounts
            employees={employees}
            canApproveAccounts={canApproveEmployees}
            onApprove={(employee) => void setEmployeeStatus(employee, ACCOUNT_STATUSES[3], "طھظ… ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط³ط§ط¨ ط¥ط¯ط§ط±ظٹظ‹ط§.")}
            onReject={(employee) =>
              void setEmployeeStatus(employee, ACCOUNT_STATUSES[4], "طھظ… ط±ظپط¶ ط§ظ„ط­ط³ط§ط¨ ط­طھظ‰ ط§ط³طھظƒظ…ط§ظ„ ط§ظ„ظ…طھط·ظ„ط¨ط§طھ.")
            }
            onSuspend={(employee) =>
              void setEmployeeStatus(employee, ACCOUNT_STATUSES[5], "طھظ… طھط¹ظ„ظٹظ‚ ط§ظ„ط­ط³ط§ط¨ ط¥ط¯ط§ط±ظٹظ‹ط§.")
            }
          />

          <AttachmentsManager
            entityType="employee"
            title="ط±ظپط¹ طµظˆط± ظˆظˆط«ط§ط¦ظ‚ ط§ظ„ظ…ظˆط¸ظپظٹظ†"
            description="ط£ط±ظپظ‚ طµظˆط±ط© ط§ظ„ظ…ظˆط¸ظپطŒ ط§ظ„ظ‡ظˆظٹط©طŒ ظ…ظ„ظپط§طھ طھط¹ط±ظٹظپظٹط©طŒ ط£ظˆ ظ…ط³طھظ†ط¯ط§طھ ط¥ط¯ط§ط±ظٹط© ط¨طµظٹط؛ط© JPG ظˆPNG ظˆPDF ظ…ط¹ ط¥ظ…ظƒط§ظ†ظٹط© ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظˆط§ظ„طھظ†ط²ظٹظ„ ظˆط§ظ„ط­ط°ظپ."
            targets={employees.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: `${item.employeeNumber} - ${item.role} - ${item.branch}`,
            }))}
          />

          <section className="glass-panel rounded-[2rem] p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--accent)]">ط³ط¬ظ„ ط§ظ„ظ…ظˆط¸ظپظٹظ†</p>
                <h2 className="text-2xl font-black">ط¨ط­ط«طŒ ظ…طھط§ط¨ط¹ط©طŒ ظˆط¥ط¬ط±ط§ط،ط§طھ ط¥ط¯ط§ط±ظٹط©</h2>
              </div>
              <div className="w-full lg:max-w-md">
                <label className="mb-2 block text-sm font-bold">ط¨ط­ط« ط³ط±ظٹط¹</label>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="ط§ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ط³ظ… ط§ظ„ظ…ط³طھط®ط¯ظ… ط£ظˆ ط§ظ„ط¬ظˆط§ظ„ ط£ظˆ ط§ظ„ط¯ظˆط±"
                  className="field-control"
                />
              </div>
              <div className="w-full lg:max-w-xs">
                <label className="mb-2 block text-sm font-bold">ط­ط§ظ„ط© ط§ظ„ط­ط³ط§ط¨</label>
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as AccountStatus | "all")
                  }
                  className="field-control"
                >
                  <option value="all">ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ</option>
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
                  title="ظ„ط§ طھظˆط¬ط¯ ظ†طھط§ط¦ط¬ ظ„ظ„ظ…ظˆط¸ظپظٹظ†"
                  description="ط¬ط±ظ‘ط¨ ظƒظ„ظ…ط© ط¨ط­ط« ظ…ط®طھظ„ظپط© ط£ظˆ ط£ط¶ظپ ظ…ظˆط¸ظپظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§ ظ„ظٹط¸ظ‡ط± ظپظٹ ط§ظ„ط¬ط¯ظˆظ„."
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
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[3], "طھظ… ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط³ط§ط¨ ط¥ط¯ط§ط±ظٹظ‹ط§.")
                  }
                  onSuspend={(employee) =>
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[5], "طھظ… طھط¹ط·ظٹظ„ ط§ظ„ط­ط³ط§ط¨ ط¥ط¯ط§ط±ظٹظ‹ط§.")
                  }
                  onReject={(employee) =>
                    void setEmployeeStatus(employee, ACCOUNT_STATUSES[4], "طھظ… ط±ظپط¶ ط§ظ„ط­ط³ط§ط¨ ط­طھظ‰ ط§ط³طھظƒظ…ط§ظ„ ط§ظ„ظ…طھط·ظ„ط¨ط§طھ.")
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
            <p className="text-sm font-bold text-[var(--accent)]">ط³ط¬ظ„ ظ†ط´ط§ط· ظ…ط®طھطµط±</p>
            <h2 className="mt-2 text-2xl font-black">ط¢ط®ط± ط§ظ„ط¹ظ…ظ„ظٹط§طھ ط¹ظ„ظ‰ ط§ظ„ظ…ظˆط¸ظپظٹظ†</h2>

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {recentEmployeeAudit.length ? (
                recentEmployeeAudit.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-[1.5rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4"
                  >
                    <p className="text-sm font-black">{entry.action}</p>
                    <p className="mt-2 font-bold">{entry.entityName ?? "ط³ط¬ظ„ ظ…ظˆط¸ظپ"}</p>
                    <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">{entry.details}</p>
                    <p className="mt-3 text-xs text-[var(--text-muted)]">
                      {new Date(entry.createdAt).toLocaleString("ar-YE")}
                    </p>
                  </div>
                ))
              ) : (
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ط¹ظ…ظ„ظٹط§طھ ظ…ظˆط¸ظپظٹظ† ط¨ط¹ط¯"
                  description="ط³طھط¸ظ‡ط± ظ‡ظ†ط§ ط¹ظ…ظ„ظٹط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ظ„طھط¹ط¯ظٹظ„ ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھظپط¹ظٹظ„ ظˆط§ظ„ط­ط°ظپ."
                />
              )}
            </div>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={pendingPasswordReset !== null}
        title="طھط£ظƒظٹط¯ ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±"
        description={
          pendingPasswordReset
            ? `ط³ظٹطھظ… طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ظ…ط±ظˆط± ظ…ط¤ظ‚طھط© ظ„ظ„ظ…ظˆط¸ظپ ${pendingPasswordReset.name} ظ…ط¹ ط·ظ„ط¨ طھط؛ظٹظٹط±ظ‡ط§ ط¹ظ†ط¯ ط£ظˆظ„ ط¯ط®ظˆظ„.`
            : ""
        }
        confirmLabel="ط¥ط¹ط§ط¯ط© ط§ظ„طھط¹ظٹظٹظ†"
        cancelLabel="ط¥ظ„ط؛ط§ط،"
        tone="primary"
        onCancel={() => setPendingPasswordReset(null)}
        onConfirm={() => void (pendingPasswordReset ? resetPassword(pendingPasswordReset) : Promise.resolve())}
      />
      <ConfirmDialog
        open={pendingDeleteEmployee !== null}
        title="طھط£ظƒظٹط¯ ط­ط°ظپ ط§ظ„ظ…ظˆط¸ظپ"
        description={
          pendingDeleteEmployee
            ? `ط³ظٹطھظ… ط­ط°ظپ ط­ط³ط§ط¨ ${pendingDeleteEmployee.name} ظ†ظ‡ط§ط¦ظٹظ‹ط§ ظ…ظ† ط§ظ„ط³ط¬ظ„ ط¨ط¹ط¯ ط§ظ„طھط£ظƒظٹط¯.`
            : ""
        }
        confirmLabel="ط­ط°ظپ"
        cancelLabel="ط¥ظ„ط؛ط§ط،"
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
