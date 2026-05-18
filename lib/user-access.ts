import { prisma } from "@/lib/prisma";
import { getSystemSettingsRecord } from "@/lib/system-settings-server";
import { OWNER_ROLE, MANAGER_ROLE } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit-server";
import type { AuthSession, AppSection, EmployeePermissionRecord } from "@/types/auth";

export type PermissionModuleKey =
  | "dashboard"
  | "patients"
  | "pharmacy"
  | "finance"
  | "services"
  | "reports"
  | "foodBaskets"
  | "employeeAllowances"
  | "users"
  | "roles"
  | "attachments"
  | "approvals"
  | "auditLog"
  | "settings"
  | "chat"
  | "assistant"
  | "supplies"
  | "notifications"
  | "webauthn";

export type PermissionKey = `${PermissionModuleKey}.${string}`;

export type PermissionCatalogItem = {
  key: PermissionKey;
  label: string;
  description: string;
  module: PermissionModuleKey;
  kind: "core" | "special";
};

export type PermissionModuleDefinition = {
  key: PermissionModuleKey;
  label: string;
  description: string;
  permissions: PermissionCatalogItem[];
};

export type StoredRoleDefinition = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  isProtected: boolean;
  permissionKeys: PermissionKey[];
  createdAt: string;
  updatedAt: string;
};

export type StoredUserPermissionOverride = {
  userId: number;
  grants: PermissionKey[];
  revokes: PermissionKey[];
  updatedAt: string;
  updatedById?: number | null;
};

type AccessControlState = {
  roles: StoredRoleDefinition[];
  userOverrides: Record<string, StoredUserPermissionOverride>;
};

const ACCESS_CONTROL_KEY = "accessControl";
const DEFAULT_SYSTEM_SETTINGS = {
  autoNotifications: true,
  dashboardMode: "smart",
};

const permissionModules: PermissionModuleDefinition[] = [
  {
    key: "dashboard",
    label: "لوحة التحكم",
    description: "الوصول إلى ملخصات النظام الرئيسية.",
    permissions: [{ key: "dashboard.view", label: "عرض", description: "عرض لوحة التحكم", module: "dashboard", kind: "core" }],
  },
  {
    key: "patients",
    label: "المرضى والحالات الطبية",
    description: "إدارة ملفات المرضى والحالات العلاجية.",
    permissions: [
      { key: "patients.view", label: "عرض", description: "عرض المرضى", module: "patients", kind: "core" },
      { key: "patients.create", label: "إضافة", description: "إضافة مريض", module: "patients", kind: "core" },
      { key: "patients.edit", label: "تعديل", description: "تعديل بيانات المريض", module: "patients", kind: "core" },
      { key: "patients.delete", label: "حذف", description: "حذف بيانات المريض", module: "patients", kind: "core" },
      { key: "patients.print", label: "طباعة", description: "طباعة بيانات المرضى", module: "patients", kind: "core" },
      { key: "patients.export", label: "تصدير", description: "تصدير بيانات المرضى", module: "patients", kind: "core" },
      { key: "patients.openCase", label: "فتح ملف علاجي", description: "فتح حالة علاجية جديدة", module: "patients", kind: "special" },
      { key: "patients.addService", label: "إضافة خدمة", description: "إضافة خدمة أو علاج للحالة", module: "patients", kind: "special" },
      { key: "patients.addApproval", label: "إضافة اعتماد", description: "إضافة اعتماد مالي للحالة", module: "patients", kind: "special" },
      { key: "patients.overrideLimit", label: "تجاوز سقف الحالة", description: "السماح بتجاوز سقف الاعتماد", module: "patients", kind: "special" },
      { key: "patients.uploadAttachment", label: "رفع مرفق", description: "إضافة مرفقات للملف", module: "patients", kind: "special" },
      { key: "patients.printInvoice", label: "طباعة فاتورة", description: "طباعة فاتورة الدعم العلاجي", module: "patients", kind: "special" },
    ],
  },
  {
    key: "pharmacy",
    label: "الصيدلية",
    description: "إدارة الأدوية والمخزون والصرف.",
    permissions: [
      { key: "pharmacy.view", label: "عرض", description: "عرض بيانات الصيدلية", module: "pharmacy", kind: "core" },
      { key: "pharmacy.create", label: "إضافة", description: "إضافة دواء", module: "pharmacy", kind: "core" },
      { key: "pharmacy.edit", label: "تعديل", description: "تعديل دواء", module: "pharmacy", kind: "core" },
      { key: "pharmacy.delete", label: "حذف", description: "حذف دواء", module: "pharmacy", kind: "core" },
      { key: "pharmacy.print", label: "طباعة", description: "طباعة تقارير الصيدلية", module: "pharmacy", kind: "core" },
      { key: "pharmacy.export", label: "تصدير", description: "تصدير بيانات الصيدلية", module: "pharmacy", kind: "core" },
      { key: "pharmacy.dispense", label: "صرف علاج", description: "صرف علاج لمريض مسجل", module: "pharmacy", kind: "special" },
      { key: "pharmacy.directDispense", label: "صرف مباشر", description: "صرف علاج مباشر", module: "pharmacy", kind: "special" },
      { key: "pharmacy.editStock", label: "تعديل مخزون", description: "تعديل كمية المخزون", module: "pharmacy", kind: "special" },
      { key: "pharmacy.overrideStock", label: "تجاوز كمية المخزون", description: "السماح بتجاوز الكمية المتاحة", module: "pharmacy", kind: "special" },
      { key: "pharmacy.disableMedicine", label: "تعطيل دواء", description: "تعطيل أو تفعيل الدواء", module: "pharmacy", kind: "special" },
    ],
  },
  {
    key: "finance",
    label: "المالية",
    description: "إدارة الاعتمادات والمصروفات المالية.",
    permissions: [
      { key: "finance.view", label: "عرض", description: "عرض المالية", module: "finance", kind: "core" },
      { key: "finance.create", label: "إضافة", description: "إضافة بيانات مالية", module: "finance", kind: "core" },
      { key: "finance.edit", label: "تعديل", description: "تعديل بيانات مالية", module: "finance", kind: "core" },
      { key: "finance.delete", label: "حذف", description: "حذف بيانات مالية", module: "finance", kind: "core" },
      { key: "finance.print", label: "طباعة", description: "طباعة التقارير المالية", module: "finance", kind: "core" },
      { key: "finance.export", label: "تصدير", description: "تصدير البيانات المالية", module: "finance", kind: "core" },
      { key: "finance.addApproval", label: "إضافة اعتماد", description: "إضافة اعتماد مالي", module: "finance", kind: "special" },
      { key: "finance.addExpense", label: "إضافة مصروف", description: "إضافة مصروف على الحالة", module: "finance", kind: "special" },
      { key: "finance.reviewOverride", label: "مراجعة تجاوز", description: "مراجعة تجاوز السقف", module: "finance", kind: "special" },
      { key: "finance.extraApproval", label: "اعتماد إضافي", description: "إضافة اعتماد إضافي", module: "finance", kind: "special" },
    ],
  },
  {
    key: "services",
    label: "الخدمات",
    description: "تعريف الخدمات الطبية الأساسية.",
    permissions: [
      { key: "services.view", label: "عرض", description: "عرض الخدمات", module: "services", kind: "core" },
      { key: "services.create", label: "إضافة", description: "إضافة خدمة", module: "services", kind: "core" },
      { key: "services.edit", label: "تعديل", description: "تعديل خدمة", module: "services", kind: "core" },
      { key: "services.delete", label: "حذف", description: "حذف خدمة", module: "services", kind: "core" },
      { key: "services.print", label: "طباعة", description: "طباعة الخدمات", module: "services", kind: "core" },
      { key: "services.export", label: "تصدير", description: "تصدير الخدمات", module: "services", kind: "core" },
    ],
  },
  {
    key: "reports",
    label: "التقارير",
    description: "الوصول إلى التقارير والتحليلات.",
    permissions: [
      { key: "reports.view", label: "عرض", description: "عرض التقارير", module: "reports", kind: "core" },
      { key: "reports.print", label: "طباعة", description: "طباعة التقارير", module: "reports", kind: "core" },
      { key: "reports.export", label: "تصدير", description: "تصدير التقارير", module: "reports", kind: "core" },
    ],
  },
  {
    key: "foodBaskets",
    label: "السلات الغذائية",
    description: "إدارة السلات الغذائية والتوزيع.",
    permissions: [
      { key: "foodBaskets.view", label: "عرض", description: "عرض السلات", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.create", label: "إضافة", description: "إضافة سلة", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.edit", label: "تعديل", description: "تعديل سلة", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.delete", label: "حذف", description: "حذف سلة", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.print", label: "طباعة", description: "طباعة السلات", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.export", label: "تصدير", description: "تصدير السلات", module: "foodBaskets", kind: "core" },
      { key: "foodBaskets.distribute", label: "توزيع سلة", description: "تنفيذ عملية التوزيع", module: "foodBaskets", kind: "special" },
      { key: "foodBaskets.updateDistribution", label: "تعديل حالة التوزيع", description: "تعديل حالة أو مسار التوزيع", module: "foodBaskets", kind: "special" },
      { key: "foodBaskets.uploadProof", label: "رفع إثبات", description: "رفع إثبات التوزيع", module: "foodBaskets", kind: "special" },
      { key: "foodBaskets.printVoucher", label: "طباعة سند", description: "طباعة سند التوزيع", module: "foodBaskets", kind: "special" },
    ],
  },
  {
    key: "employeeAllowances",
    label: "مبالغ الموظفين",
    description: "تسجيل الاستلامات الشهرية الخاصة بالموظفين مع خصوصية كاملة.",
    permissions: [
      { key: "employeeAllowances.viewOwn", label: "عرض سجلاتي", description: "عرض السجلات الخاصة بالمستخدم نفسه", module: "employeeAllowances", kind: "core" },
      { key: "employeeAllowances.createOwn", label: "تسجيل لنفسي", description: "تسجيل مبلغ مستلم للحساب الحالي", module: "employeeAllowances", kind: "special" },
      { key: "employeeAllowances.viewAll", label: "عرض الكل", description: "عرض جميع سجلات الموظفين", module: "employeeAllowances", kind: "core" },
      { key: "employeeAllowances.createForEmployee", label: "تسجيل لموظف", description: "تسجيل مبلغ لموظف آخر", module: "employeeAllowances", kind: "special" },
      { key: "employeeAllowances.export", label: "تصدير", description: "تصدير سجل مبالغ الموظفين", module: "employeeAllowances", kind: "core" },
    ],
  },
  {
    key: "users",
    label: "المستخدمون والصلاحيات",
    description: "إدارة حسابات المستخدمين.",
    permissions: [
      { key: "users.view", label: "عرض", description: "عرض المستخدمين", module: "users", kind: "core" },
      { key: "users.create", label: "إضافة", description: "إضافة مستخدم", module: "users", kind: "core" },
      { key: "users.edit", label: "تعديل", description: "تعديل بيانات المستخدم", module: "users", kind: "core" },
      { key: "users.delete", label: "حذف", description: "حذف مستخدم", module: "users", kind: "core" },
      { key: "users.managePermissions", label: "إدارة الصلاحيات", description: "تعديل صلاحيات المستخدمين", module: "users", kind: "special" },
      { key: "users.resetPassword", label: "إعادة تعيين كلمة المرور", description: "إعادة تعيين كلمة مرور المستخدم", module: "users", kind: "special" },
      { key: "users.changeStatus", label: "تغيير حالة الحساب", description: "تفعيل أو إيقاف المستخدم", module: "users", kind: "special" },
    ],
  },
  {
    key: "roles",
    label: "الأدوار",
    description: "إدارة الأدوار وقوالب الصلاحيات.",
    permissions: [
      { key: "roles.view", label: "عرض", description: "عرض الأدوار", module: "roles", kind: "core" },
      { key: "roles.create", label: "إضافة", description: "إضافة دور", module: "roles", kind: "core" },
      { key: "roles.edit", label: "تعديل", description: "تعديل دور", module: "roles", kind: "core" },
      { key: "roles.delete", label: "حذف", description: "حذف أو تعطيل دور", module: "roles", kind: "core" },
      { key: "roles.duplicate", label: "نسخ دور", description: "نسخ دور موجود", module: "roles", kind: "special" },
    ],
  },
  {
    key: "attachments",
    label: "المرفقات",
    description: "الوصول إلى المرفقات وإدارتها.",
    permissions: [
      { key: "attachments.view", label: "عرض", description: "عرض المرفقات", module: "attachments", kind: "core" },
      { key: "attachments.upload", label: "رفع", description: "رفع مرفق", module: "attachments", kind: "core" },
      { key: "attachments.delete", label: "حذف", description: "حذف مرفق", module: "attachments", kind: "core" },
      { key: "attachments.setPrimary", label: "تعيين أساسي", description: "تحديد المرفق الأساسي", module: "attachments", kind: "special" },
    ],
  },
  {
    key: "approvals",
    label: "الطلبات والموافقات",
    description: "إدارة الطلبات والموافقات.",
    permissions: [
      { key: "approvals.view", label: "عرض", description: "عرض الطلبات", module: "approvals", kind: "core" },
      { key: "approvals.approve", label: "موافقة", description: "اعتماد الطلب", module: "approvals", kind: "special" },
      { key: "approvals.reject", label: "رفض", description: "رفض الطلب", module: "approvals", kind: "special" },
      { key: "approvals.openPatientFile", label: "فتح ملف المريض", description: "الانتقال إلى ملف المريض", module: "approvals", kind: "special" },
    ],
  },
  {
    key: "auditLog",
    label: "سجل العمليات",
    description: "عرض سجل النشاط والتصدير.",
    permissions: [
      { key: "auditLog.view", label: "عرض", description: "عرض سجل العمليات", module: "auditLog", kind: "core" },
      { key: "auditLog.export", label: "تصدير", description: "تصدير سجل العمليات", module: "auditLog", kind: "core" },
    ],
  },
  {
    key: "settings",
    label: "الإعدادات",
    description: "إدارة إعدادات النظام.",
    permissions: [
      { key: "settings.view", label: "عرض", description: "عرض الإعدادات", module: "settings", kind: "core" },
      { key: "settings.edit", label: "تعديل", description: "تعديل الإعدادات", module: "settings", kind: "core" },
    ],
  },
  {
    key: "chat",
    label: "المحادثات",
    description: "الوصول إلى المحادثات الداخلية.",
    permissions: [
      { key: "chat.view", label: "عرض", description: "عرض المحادثات", module: "chat", kind: "core" },
      { key: "chat.send", label: "إرسال", description: "إرسال الرسائل", module: "chat", kind: "special" },
    ],
  },
  {
    key: "assistant",
    label: "المساعد الذكي",
    description: "استخدام المساعد الذكي داخل النظام.",
    permissions: [
      { key: "assistant.view", label: "عرض", description: "عرض واجهة المساعد", module: "assistant", kind: "core" },
      { key: "assistant.use", label: "استخدام", description: "استخدام أدوات المساعد الذكي", module: "assistant", kind: "special" },
    ],
  },
  {
    key: "supplies",
    label: "المستلزمات",
    description: "إدارة المستلزمات الطبية.",
    permissions: [
      { key: "supplies.view", label: "عرض", description: "عرض المستلزمات", module: "supplies", kind: "core" },
      { key: "supplies.create", label: "إضافة", description: "إضافة مستلزم", module: "supplies", kind: "core" },
      { key: "supplies.edit", label: "تعديل", description: "تعديل مستلزم", module: "supplies", kind: "core" },
      { key: "supplies.delete", label: "حذف", description: "حذف مستلزم", module: "supplies", kind: "core" },
      { key: "supplies.print", label: "طباعة", description: "طباعة المستلزمات", module: "supplies", kind: "core" },
      { key: "supplies.export", label: "تصدير", description: "تصدير المستلزمات", module: "supplies", kind: "core" },
    ],
  },
  {
    key: "notifications",
    label: "الإشعارات",
    description: "الوصول إلى الإشعارات.",
    permissions: [
      { key: "notifications.view", label: "عرض", description: "عرض الإشعارات", module: "notifications", kind: "core" },
      { key: "notifications.markRead", label: "تعليم كمقروء", description: "تعليم الإشعار كمقروء", module: "notifications", kind: "special" },
    ],
  },
  {
    key: "webauthn",
    label: "Passkeys / WebAuthn",
    description: "إدارة الأجهزة والاعتماد الآمن للمستخدم باستخدام Passkeys",
    permissions: [
      { key: "webauthn.view", label: "عرض الأجهزة", description: "عرض أجهزة Passkeys المسجلة للمستخدم", module: "webauthn", kind: "core" },
      { key: "webauthn.manage", label: "إدارة Passkeys", description: "إلغاء تسجيل أو فرض Passkeys للمستخدمين", module: "webauthn", kind: "special" },
    ],
  },
];

export const PERMISSION_MODULES = permissionModules;
export const PERMISSION_CATALOG = permissionModules.flatMap((module) => module.permissions);
export const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((item) => item.key);

function slugifyRoleName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "custom-role";
}

function nowIso() {
  return new Date().toISOString();
}

function uniqueKeys(keys: Iterable<string>) {
  return Array.from(new Set(Array.from(keys).filter(Boolean))).sort() as PermissionKey[];
}

function uniqueRoleDefinitions(roles: StoredRoleDefinition[]) {
  const seen = new Map<string, StoredRoleDefinition>();
  for (const role of roles) {
    seen.set(role.name, {
      ...role,
      permissionKeys: uniqueKeys(role.permissionKeys),
    });
  }
  return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name, "ar"));
}

function emptyState(): AccessControlState {
  return {
    roles: [],
    userOverrides: {},
  };
}

export const DEFAULT_ROLE_TEMPLATES: StoredRoleDefinition[] = [
  {
    id: slugifyRoleName("مالك النظام"),
    name: "مالك النظام",
    description: "وصول كامل وغير مقيد إلى جميع الوحدات والصلاحيات.",
    isActive: true,
    isProtected: true,
    permissionKeys: ALL_PERMISSION_KEYS,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("مدير النظام"),
    name: "مدير النظام",
    description: "وصول تشغيلي كامل لإدارة العمل اليومي.",
    isActive: true,
    isProtected: true,
    permissionKeys: ALL_PERMISSION_KEYS.filter((key) => key !== "users.delete"),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("نائب المدير"),
    name: "نائب المدير",
    description: "إشراف تشغيلي واسع مع صلاحيات أقل من مدير النظام.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "patients.view",
      "patients.create",
      "patients.edit",
      "patients.addService",
      "patients.addApproval",
      "patients.printInvoice",
      "pharmacy.view",
      "pharmacy.dispense",
      "finance.view",
      "finance.addApproval",
      "finance.addExpense",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "reports.view",
      "reports.print",
      "attachments.view",
      "attachments.upload",
      "auditLog.view",
      "approvals.view",
      "approvals.approve",
      "chat.view",
      "chat.send",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("محاسب"),
    name: "محاسب",
    description: "صلاحيات مالية وتقارير مع عرض مالي للحالات.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "finance.view",
      "finance.create",
      "finance.edit",
      "finance.addApproval",
      "finance.addExpense",
      "finance.reviewOverride",
      "finance.extraApproval",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "reports.view",
      "reports.export",
      "patients.view",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("صيدلي"),
    name: "صيدلي",
    description: "إدارة الصرف والمخزون مع وصول محدود لملف المريض.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "pharmacy.view",
      "pharmacy.create",
      "pharmacy.edit",
      "pharmacy.dispense",
      "pharmacy.directDispense",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "patients.view",
      "patients.addService",
      "reports.view",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("موظف استقبال / إداري مرضى"),
    name: "موظف استقبال / إداري مرضى",
    description: "استقبال المرضى وفتح الملفات وإضافة الخدمات.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "patients.view",
      "patients.create",
      "patients.edit",
      "patients.openCase",
      "patients.addService",
      "patients.uploadAttachment",
      "patients.printInvoice",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "services.view",
      "attachments.view",
      "attachments.upload",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("مراقب / عرض فقط"),
    name: "مراقب / عرض فقط",
    description: "عرض فقط للوحدات المسموح بها بدون تعديل.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "patients.view",
      "pharmacy.view",
      "finance.view",
      "reports.view",
      "foodBaskets.view",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "attachments.view",
      "auditLog.view",
      "notifications.view",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("موزع السلات الغذائية / التاجر"),
    name: "موزع السلات الغذائية / التاجر",
    description: "إدارة وتوزيع السلات الغذائية دون وصول للمرضى أو المالية.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "foodBaskets.view",
      "foodBaskets.create",
      "foodBaskets.edit",
      "foodBaskets.distribute",
      "foodBaskets.updateDistribution",
      "foodBaskets.uploadProof",
      "foodBaskets.printVoucher",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "reports.view",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("مسؤول مرفقات"),
    name: "مسؤول مرفقات",
    description: "إدارة مرفقات النظام وتحديد المرفقات الأساسية.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "attachments.view",
      "attachments.upload",
      "attachments.delete",
      "attachments.setPrimary",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "patients.uploadAttachment",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("مسؤول تقارير"),
    name: "مسؤول تقارير",
    description: "الوصول إلى التقارير والطباعة والتصدير.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys([
      "dashboard.view",
      "reports.view",
      "reports.print",
      "reports.export",
      "employeeAllowances.viewOwn",
      "employeeAllowances.createOwn",
      "auditLog.view",
      "auditLog.export",
    ]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: slugifyRoleName("مستخدم مخصص"),
    name: "مستخدم مخصص",
    description: "قالب مرن لتخصيص الصلاحيات يدويًا.",
    isActive: true,
    isProtected: false,
    permissionKeys: uniqueKeys(["dashboard.view"]),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

const templateLookup = new Map(DEFAULT_ROLE_TEMPLATES.map((template) => [template.name, template]));

function parseGeneralSettings(raw: string | null | undefined) {
  if (!raw?.trim()) {
    return { ...DEFAULT_SYSTEM_SETTINGS } as Record<string, unknown>;
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return typeof parsed === "object" && parsed ? parsed : { ...DEFAULT_SYSTEM_SETTINGS };
  } catch {
    return { ...DEFAULT_SYSTEM_SETTINGS };
  }
}

function parseAccessControlState(value: unknown): AccessControlState {
  if (!value || typeof value !== "object") {
    return emptyState();
  }

  const state = value as Partial<AccessControlState>;
  return {
    roles: Array.isArray(state.roles)
      ? state.roles
          .filter((item): item is StoredRoleDefinition => !!item && typeof item === "object")
          .map((role) => ({
            id: role.id || slugifyRoleName(role.name),
            name: role.name,
            description: role.description || "",
            isActive: role.isActive !== false,
            isProtected: !!role.isProtected,
            permissionKeys: uniqueKeys(Array.isArray(role.permissionKeys) ? role.permissionKeys : []),
            createdAt: role.createdAt || nowIso(),
            updatedAt: role.updatedAt || nowIso(),
          }))
      : [],
    userOverrides:
      state.userOverrides && typeof state.userOverrides === "object"
        ? Object.fromEntries(
            Object.entries(state.userOverrides).map(([key, override]) => {
              const value = override as StoredUserPermissionOverride;
              return [
                key,
                {
                  userId: Number(value?.userId || key),
                  grants: uniqueKeys(Array.isArray(value?.grants) ? value.grants : []),
                  revokes: uniqueKeys(Array.isArray(value?.revokes) ? value.revokes : []),
                  updatedAt: value?.updatedAt || nowIso(),
                  updatedById: typeof value?.updatedById === "number" ? value.updatedById : null,
                },
              ];
            }),
          )
        : {},
  };
}

function permissionKeysFromLegacyRecords(records: Array<{
  module: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
}>) {
  const keys = new Set<string>();

  for (const permission of records) {
    const sectionKey = permission.module as AppSection;
    const mapping = legacyModuleToPermissionPrefix(sectionKey);
    if (!mapping) {
      continue;
    }

    if (permission.canRead) keys.add(`${mapping}.view`);
    if (permission.canCreate) keys.add(`${mapping}.create`);
    if (permission.canUpdate) keys.add(`${mapping}.edit`);
    if (permission.canDelete) keys.add(`${mapping}.delete`);
    if (permission.canApprove) keys.add(`${mapping}.approve`);
    if (permission.canExport) keys.add(`${mapping}.export`);
  }

  return uniqueKeys(keys);
}

function legacyModuleToPermissionPrefix(module: AppSection) {
  switch (module) {
    case "dashboard":
      return "dashboard";
    case "patients":
      return "patients";
    case "pharmacy":
      return "pharmacy";
    case "finance":
      return "finance";
    case "hospitalServices":
      return "services";
    case "reports":
      return "reports";
    case "foodBaskets":
      return "foodBaskets";
    case "employees":
      return "users";
    case "attachments":
      return "attachments";
    case "activity":
      return "auditLog";
    case "settings":
      return "settings";
    case "chat":
      return "chat";
    case "ai":
      return "assistant";
    case "supplies":
      return "supplies";
    case "cases":
      return "approvals";
    default:
      return null;
  }
}

function permissionPrefixToLegacyModule(module: PermissionModuleKey): AppSection | null {
  switch (module) {
    case "dashboard":
      return "dashboard";
    case "patients":
      return "patients";
    case "pharmacy":
      return "pharmacy";
    case "finance":
      return "finance";
    case "services":
      return "hospitalServices";
    case "reports":
      return "reports";
    case "foodBaskets":
      return "foodBaskets";
    case "employeeAllowances":
      return null;
    case "users":
    case "roles":
      return "employees";
    case "attachments":
      return "attachments";
    case "approvals":
      return "cases";
    case "auditLog":
      return "activity";
    case "settings":
      return "settings";
    case "chat":
      return "chat";
    case "assistant":
      return "ai";
    case "supplies":
      return "supplies";
    case "notifications":
      return null;
    default:
      return null;
  }
}

function permissionKeyToLegacyAssignment(key: string) {
  const [module, action] = key.split(".");
  const legacyModule = permissionPrefixToLegacyModule(module as PermissionModuleKey);
  if (!legacyModule) {
    return null;
  }

  return {
    module: legacyModule,
    action,
  };
}

export function buildLegacyPermissionRowsFromKeys(keys: PermissionKey[], userId: number) {
  const map = new Map<AppSection, EmployeePermissionRecord>();
  const timestamp = nowIso();

  for (const key of keys) {
    const assignment = permissionKeyToLegacyAssignment(key);
    if (!assignment) {
      continue;
    }

    const existing =
      map.get(assignment.module) ??
      ({
        id: 0,
        userId,
        module: assignment.module,
        canRead: false,
        canCreate: false,
        canUpdate: false,
        canDelete: false,
        canApprove: false,
        canExport: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      } satisfies EmployeePermissionRecord);

    if (assignment.action === "view") existing.canRead = true;
    if (assignment.action === "create") existing.canCreate = true;
    if (assignment.action === "edit") existing.canUpdate = true;
    if (assignment.action === "delete") existing.canDelete = true;
    if (assignment.action === "approve") existing.canApprove = true;
    if (assignment.action === "export") existing.canExport = true;
    if (assignment.action === "print") existing.canExport = true;
    if (assignment.action === "managePermissions") {
      existing.canRead = true;
      existing.canUpdate = true;
      existing.canApprove = true;
    }
    if (assignment.action === "changeStatus") {
      existing.canRead = true;
      existing.canUpdate = true;
    }
    if (assignment.action === "duplicate") {
      existing.canRead = true;
      existing.canCreate = true;
    }

    map.set(assignment.module, existing);
  }

  return Array.from(map.values());
}

export async function ensureAccessControlState() {
  const settings = await getSystemSettingsRecord();
  const ensuredSettings =
    settings ??
    (await prisma.systemSettings.create({
      data: {
        id: 1,
        enabledModules: JSON.stringify({}),
        generalSettings: JSON.stringify(DEFAULT_SYSTEM_SETTINGS),
      },
    }));

  const generalSettings = parseGeneralSettings(ensuredSettings.generalSettings);
  const state = parseAccessControlState(generalSettings[ACCESS_CONTROL_KEY]);
  let changed = false;

  for (const template of DEFAULT_ROLE_TEMPLATES) {
    if (!state.roles.some((role) => role.name === template.name)) {
      state.roles.push(template);
      changed = true;
    }
  }

  const groupedRoles = await prisma.user.groupBy({
    by: ["role"],
    _count: { role: true },
    orderBy: { role: "asc" },
  });

  for (const grouped of groupedRoles) {
    if (!state.roles.some((role) => role.name === grouped.role)) {
      const sampleUser = await prisma.user.findFirst({
        where: { role: grouped.role },
        select: {
          permissions: {
            select: {
              module: true,
              canRead: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true,
              canApprove: true,
              canExport: true,
            },
          },
        },
      });

      state.roles.push({
        id: slugifyRoleName(grouped.role),
        name: grouped.role,
        description: "دور موجود مسبقًا في النظام وتم حفظه تلقائيًا.",
        isActive: true,
        isProtected: grouped.role === OWNER_ROLE || grouped.role === MANAGER_ROLE,
        permissionKeys: permissionKeysFromLegacyRecords(sampleUser?.permissions ?? []),
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      changed = true;
    }
  }

  state.roles = uniqueRoleDefinitions(state.roles);

  if (changed) {
    generalSettings[ACCESS_CONTROL_KEY] = state;
    await prisma.systemSettings.update({
      where: { id: 1 },
      data: {
        generalSettings: JSON.stringify(generalSettings),
      },
    });
  }

  return state;
}

async function saveAccessControlState(state: AccessControlState) {
  const settings = await ensureAccessControlState();
  const currentRecord = await getSystemSettingsRecord();
  const generalSettings = parseGeneralSettings(currentRecord?.generalSettings);
  generalSettings[ACCESS_CONTROL_KEY] = {
    ...state,
    roles: uniqueRoleDefinitions(state.roles),
  };

  await prisma.systemSettings.update({
    where: { id: 1 },
    data: {
      generalSettings: JSON.stringify(generalSettings),
    },
  });

  return settings;
}

export async function listRolesWithCounts() {
  const state = await ensureAccessControlState();
  const counts = await prisma.user.groupBy({
    by: ["role"],
    _count: { role: true },
    orderBy: { role: "asc" },
  });
  const countMap = new Map(counts.map((item) => [item.role, item._count.role]));

  return state.roles.map((role) => ({
    ...role,
    usersCount: countMap.get(role.name) ?? 0,
    permissionsCount: role.permissionKeys.length,
  }));
}

export function listPermissionCatalog() {
  return PERMISSION_MODULES;
}

export function listPermissionTemplates() {
  return DEFAULT_ROLE_TEMPLATES.map((template) => ({
    ...template,
    modules: Array.from(new Set(template.permissionKeys.map((item) => item.split(".")[0]))),
    highlightedPermissions: template.permissionKeys.slice(0, 8),
  }));
}

export async function findRoleDefinitionById(roleId: string) {
  const state = await ensureAccessControlState();
  return state.roles.find((role) => role.id === roleId) ?? null;
}

export async function findRoleDefinitionByName(roleName: string) {
  const state = await ensureAccessControlState();
  return state.roles.find((role) => role.name === roleName) ?? null;
}

export function getRoleTemplateByName(roleName: string) {
  return templateLookup.get(roleName) ?? null;
}

export function isProtectedRoleName(roleName: string) {
  return roleName === OWNER_ROLE || roleName === MANAGER_ROLE;
}

export async function getUserPermissionOverride(userId: number) {
  const state = await ensureAccessControlState();
  return state.userOverrides[String(userId)] ?? null;
}

export async function getEffectivePermissionKeysForUser(user: { id: number; role: string }) {
  const state = await ensureAccessControlState();
  const baseRole = state.roles.find((role) => role.name === user.role);
  const baseKeys =
    user.role === OWNER_ROLE ? ALL_PERMISSION_KEYS : baseRole?.permissionKeys ?? [];
  const override = state.userOverrides[String(user.id)];
  const effectiveKeys = new Set<PermissionKey>(baseKeys);

  if (override) {
    for (const revoked of override.revokes) effectiveKeys.delete(revoked);
    for (const granted of override.grants) effectiveKeys.add(granted);
  }

  if (user.role === OWNER_ROLE) {
    for (const key of ["users.view", "users.managePermissions", "roles.view", "roles.edit", "roles.create"] as PermissionKey[]) {
      effectiveKeys.add(key);
    }
  }

  return uniqueKeys(effectiveKeys);
}

export function buildOverrideFromSelection(baseKeys: PermissionKey[], selectedKeys: PermissionKey[]) {
  const baseSet = new Set(baseKeys);
  const selectedSet = new Set(selectedKeys);
  const grants = Array.from(selectedSet).filter((key) => !baseSet.has(key)) as PermissionKey[];
  const revokes = Array.from(baseSet).filter((key) => !selectedSet.has(key)) as PermissionKey[];
  return {
    grants: uniqueKeys(grants),
    revokes: uniqueKeys(revokes),
  };
}

export async function syncUserDerivedPermissions(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!user) {
    return null;
  }

  const effectiveKeys = await getEffectivePermissionKeysForUser(user);
  const rows = buildLegacyPermissionRowsFromKeys(effectiveKeys, user.id);

  await prisma.$transaction([
    prisma.employeePermission.deleteMany({ where: { userId: user.id } }),
    ...(rows.length
      ? [
          prisma.employeePermission.createMany({
            data: rows.map((row) => ({
              userId: row.userId,
              module: row.module,
              canRead: row.canRead,
              canCreate: row.canCreate,
              canUpdate: row.canUpdate,
              canDelete: row.canDelete,
              canApprove: row.canApprove,
              canExport: row.canExport,
            })),
          }),
        ]
      : []),
  ]);

  return {
    userId: user.id,
    effectiveKeys,
  };
}

export async function syncUsersForRole(roleName: string) {
  const users = await prisma.user.findMany({
    where: { role: roleName },
    select: { id: true },
  });

  for (const user of users) {
    await syncUserDerivedPermissions(user.id);
  }
}

export async function createOrUpdateRole(
  input: {
    id?: string;
    name: string;
    description: string;
    isActive?: boolean;
    permissionKeys: PermissionKey[];
  },
  actor?: AuthSession | null,
) {
  const state = await ensureAccessControlState();
  const now = nowIso();
  const existing = input.id ? state.roles.find((role) => role.id === input.id) : state.roles.find((role) => role.name === input.name);

  if (existing?.isProtected && input.name !== existing.name) {
    throw new Error("لا يمكن إعادة تسمية الدور المحمي.");
  }

  const protectedTarget = existing?.name || input.name;
  if (protectedTarget === OWNER_ROLE && actor?.role !== OWNER_ROLE) {
    throw new Error("لا يمكن تعديل دور مالك النظام إلا من خلال مالك النظام نفسه.");
  }
  if (
    protectedTarget === MANAGER_ROLE &&
    actor?.role !== OWNER_ROLE &&
    actor?.role !== MANAGER_ROLE
  ) {
    throw new Error("لا يمكن تعديل دور مدير النظام إلا من جهة إدارية أعلى.");
  }
  if (isProtectedRoleName(protectedTarget)) {
    const requiredKeys = protectedTarget === OWNER_ROLE
      ? ["users.view", "users.managePermissions", "roles.view", "roles.edit", "roles.create"]
      : ["users.view", "roles.view"];
    for (const key of requiredKeys) {
      if (!input.permissionKeys.includes(key as PermissionKey)) {
        throw new Error("لا يمكن سحب الصلاحيات الأساسية من الدور المحمي.");
      }
    }
    if (input.isActive === false) {
      throw new Error("لا يمكن تعطيل الدور المحمي.");
    }
  }

  const nextRole: StoredRoleDefinition = {
    id: existing?.id || input.id || slugifyRoleName(input.name),
    name: input.name.trim(),
    description: input.description.trim(),
    isActive: input.isActive !== false,
    isProtected: existing?.isProtected ?? isProtectedRoleName(input.name),
    permissionKeys: uniqueKeys(input.permissionKeys),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  state.roles = uniqueRoleDefinitions([
    ...state.roles.filter((role) => role.id !== nextRole.id),
    nextRole,
  ]);

  await saveAccessControlState(state);
  await syncUsersForRole(nextRole.name);
  await createAuditLog({
    action: existing ? "تعديل" : "إضافة",
    module: "الأدوار",
    entityType: "role",
    entityId: nextRole.id,
    entityName: nextRole.name,
    actor,
    details: existing
      ? `تم تعديل الدور ${nextRole.name} وصلاحياته.`
      : `تم إنشاء الدور ${nextRole.name}.`,
    oldValues: existing ?? null,
    newValues: nextRole,
  });

  return nextRole;
}

export async function duplicateRoleDefinition(
  roleId: string,
  input: { name: string; description: string },
  actor?: AuthSession | null,
) {
  const original = await findRoleDefinitionById(roleId);
  if (!original) {
    throw new Error("الدور المطلوب غير موجود.");
  }

  return createOrUpdateRole(
    {
      name: input.name,
      description: input.description || `نسخة من ${original.name}`,
      permissionKeys: original.permissionKeys,
      isActive: true,
    },
    actor,
  );
}

export async function setRoleActiveState(roleId: string, isActive: boolean, actor?: AuthSession | null) {
  const state = await ensureAccessControlState();
  const role = state.roles.find((item) => item.id === roleId);
  if (!role) {
    throw new Error("الدور المطلوب غير موجود.");
  }
  if (role.isProtected) {
    if (role.name === OWNER_ROLE && actor?.role !== OWNER_ROLE) {
      throw new Error("لا يمكن إدارة دور مالك النظام إلا من خلال مالك النظام.");
    }
    if (role.name === MANAGER_ROLE && actor?.role !== OWNER_ROLE) {
      throw new Error("لا يمكن تعطيل دور مدير النظام إلا من خلال مالك النظام.");
    }
    throw new Error("لا يمكن تعطيل الدور المحمي.");
  }
  if (!isActive) {
    const activeUsers = await prisma.user.count({
      where: {
        role: role.name,
        accountStatus: {
          notIn: ["موقوف", "مرفوض"],
        },
      },
    });
    if (activeUsers > 0) {
      throw new Error("لا يمكن تعطيل الدور لأنه مرتبط بمستخدمين نشطين");
    }
  }

  role.isActive = isActive;
  role.updatedAt = nowIso();
  await saveAccessControlState(state);
  await createAuditLog({
    action: "تعديل",
    module: "الأدوار",
    entityType: "role",
    entityId: role.id,
    entityName: role.name,
    actor,
    details: isActive ? `تم تفعيل الدور ${role.name}.` : `تم تعطيل الدور ${role.name}.`,
    newValues: role,
  });

  return role;
}

export async function saveUserPermissionOverride(
  input: {
    userId: number;
    grants: PermissionKey[];
    revokes: PermissionKey[];
  },
  actor?: AuthSession | null,
) {
  const state = await ensureAccessControlState();
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { id: true, name: true, role: true, accountStatus: true },
  });

  if (!user) {
    throw new Error("المستخدم المطلوب غير موجود.");
  }

  if (user.role === OWNER_ROLE && actor?.role !== OWNER_ROLE) {
    throw new Error("لا يمكن تعديل صلاحيات مالك النظام إلا من خلال مالك النظام.");
  }
  if (
    user.role === MANAGER_ROLE &&
    actor?.role !== OWNER_ROLE &&
    actor?.role !== MANAGER_ROLE
  ) {
    throw new Error("لا يمكن تعديل صلاحيات مدير النظام إلا من جهة إدارية أعلى.");
  }

  if (user.role === OWNER_ROLE) {
    const ownerBase = ALL_PERMISSION_KEYS;
    const selected = uniqueKeys(ownerBase.filter((key) => !input.revokes.includes(key as PermissionKey)).concat(input.grants));
    const required = ["users.view", "users.managePermissions", "roles.view", "roles.edit", "roles.create"];
    if (required.some((key) => !selected.includes(key as PermissionKey))) {
      throw new Error("لا يمكن سحب الصلاحيات الأساسية من مالك النظام.");
    }
  }

  const current = state.userOverrides[String(user.id)] ?? null;
  state.userOverrides[String(user.id)] = {
    userId: user.id,
    grants: uniqueKeys(input.grants),
    revokes: uniqueKeys(input.revokes),
    updatedAt: nowIso(),
    updatedById: actor?.id ?? null,
  };

  await saveAccessControlState(state);
  const synced = await syncUserDerivedPermissions(user.id);
  await createAuditLog({
    action: "تعديل",
    module: "صلاحيات المستخدمين",
    entityType: "user-permissions",
    entityId: user.id,
    entityName: user.name,
    actor,
    details: `تم تحديث تخصيص صلاحيات المستخدم ${user.name}.`,
    oldValues: current,
    newValues: state.userOverrides[String(user.id)],
  });

  return {
    override: state.userOverrides[String(user.id)],
    effectiveKeys: synced?.effectiveKeys ?? [],
  };
}

export async function resetUserPermissionsToRole(userId: number, actor?: AuthSession | null) {
  const state = await ensureAccessControlState();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true },
  });

  if (!user) {
    throw new Error("المستخدم المطلوب غير موجود.");
  }

  if (user.role === OWNER_ROLE && actor?.role !== OWNER_ROLE) {
    throw new Error("لا يمكن إعادة صلاحيات مالك النظام إلا من خلال مالك النظام.");
  }
  if (
    user.role === MANAGER_ROLE &&
    actor?.role !== OWNER_ROLE &&
    actor?.role !== MANAGER_ROLE
  ) {
    throw new Error("لا يمكن إعادة صلاحيات مدير النظام إلا من جهة إدارية أعلى.");
  }

  const previous = state.userOverrides[String(user.id)] ?? null;
  delete state.userOverrides[String(user.id)];
  await saveAccessControlState(state);
  const synced = await syncUserDerivedPermissions(user.id);
  await createAuditLog({
    action: "تعديل",
    module: "صلاحيات المستخدمين",
    entityType: "user-permissions",
    entityId: user.id,
    entityName: user.name,
    actor,
    details: `تمت إعادة صلاحيات المستخدم ${user.name} إلى صلاحيات الدور.`,
    oldValues: previous,
    newValues: null,
  });

  return {
    effectiveKeys: synced?.effectiveKeys ?? [],
  };
}

export async function enrichUserPermissionsPayload(user: {
  id: number;
  role: string;
  name?: string;
}) {
  const state = await ensureAccessControlState();
  const role = state.roles.find((item) => item.name === user.role) ?? null;
  const override = state.userOverrides[String(user.id)] ?? null;
  const effectivePermissionKeys = await getEffectivePermissionKeysForUser({
    id: user.id,
    role: user.role,
  });

  return {
    roleDefinition: role,
    userOverride: override,
    effectivePermissionKeys,
    rolePermissionKeys: role?.permissionKeys ?? [],
  };
}

export async function actorHasPermissionKey(actor: { id: number; role: string }, key: PermissionKey) {
  const effectiveKeys = await getEffectivePermissionKeysForUser(actor);
  return effectiveKeys.includes(key);
}

export async function actorHasAnyPermissionKey(actor: { id: number; role: string }, keys: PermissionKey[]) {
  const effectiveKeys = await getEffectivePermissionKeysForUser(actor);
  return keys.some((key) => effectiveKeys.includes(key));
}
