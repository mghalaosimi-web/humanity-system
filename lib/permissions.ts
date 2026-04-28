import type {
  AppSection,
  AppUser,
  EmployeePermissionRecord,
  PermissionAction,
  UserRole,
} from "@/types/auth";

export const OWNER_ROLE = "مالك النظام" as const;
export const MANAGER_ROLE = "مدير النظام" as const;

export const SECTION_LABELS: Record<AppSection, string> = {
  dashboard: "الرئيسية",
  cases: "الحالات",
  prisoners: "السجناء",
  employees: "الموظفون",
  finance: "المالية",
  pharmacy: "الصيدلية",
  supplies: "المستلزمات الطبية",
  foodBaskets: "السلات الغذائية",
  reports: "التقارير",
  activity: "سجل النشاط",
  ai: "المساعد الذكي",
  hospitalServices: "خدمات المستشفى",
  settings: "الإعدادات",
};

export const SECTION_PATHS: Record<AppSection, string> = {
  dashboard: "/",
  cases: "/cases",
  prisoners: "/prisoners",
  employees: "/employees",
  finance: "/finance",
  pharmacy: "/pharmacy",
  supplies: "/supplies",
  foodBaskets: "/food-baskets",
  reports: "/reports",
  activity: "/activity",
  ai: "/ai",
  hospitalServices: "/hospital-services",
  settings: "/settings",
};

type SectionAccess = Record<PermissionAction, boolean>;
type PermissionMap = Record<AppSection, SectionAccess>;

function createSectionAccess(
  read = false,
  create = false,
  update = false,
  remove = false,
  approve = false,
  exportData = false,
): SectionAccess {
  return {
    read,
    create,
    update,
    delete: remove,
    approve,
    export: exportData,
  };
}

const emptySectionAccess = createSectionAccess();

function buildEmptyPermissions(): PermissionMap {
  return {
    dashboard: createSectionAccess(true, false, false, false, false, false),
    cases: { ...emptySectionAccess },
    prisoners: { ...emptySectionAccess },
    employees: { ...emptySectionAccess },
    finance: { ...emptySectionAccess },
    pharmacy: { ...emptySectionAccess },
    supplies: { ...emptySectionAccess },
    foodBaskets: { ...emptySectionAccess },
    reports: { ...emptySectionAccess },
    activity: { ...emptySectionAccess },
    ai: { ...emptySectionAccess },
    hospitalServices: { ...emptySectionAccess },
    settings: { ...emptySectionAccess },
  };
}

export const rolePermissionMatrix: Record<UserRole, PermissionMap> = {
  "مالك النظام": {
    dashboard: createSectionAccess(true, true, true, true, true, true),
    cases: createSectionAccess(true, true, true, true, true, true),
    prisoners: createSectionAccess(true, true, true, true, true, true),
    employees: createSectionAccess(true, true, true, true, true, true),
    finance: createSectionAccess(true, true, true, true, true, true),
    pharmacy: createSectionAccess(true, true, true, true, true, true),
    supplies: createSectionAccess(true, true, true, true, true, true),
    foodBaskets: createSectionAccess(true, true, true, true, true, true),
    reports: createSectionAccess(true, true, true, true, true, true),
    activity: createSectionAccess(true, true, true, true, true, true),
    ai: createSectionAccess(true, true, true, true, true, true),
    hospitalServices: createSectionAccess(true, true, true, true, true, true),
    settings: createSectionAccess(true, true, true, true, true, true),
  },
  "مدير النظام": {
    ...buildEmptyPermissions(),
    cases: createSectionAccess(true, true, true, true, true, true),
    prisoners: createSectionAccess(true, true, true, true, true, true),
    employees: createSectionAccess(true, true, true, true, true, true),
    finance: createSectionAccess(true, true, true, true, true, true),
    pharmacy: createSectionAccess(true, true, true, true, true, true),
    supplies: createSectionAccess(true, true, true, true, true, true),
    foodBaskets: createSectionAccess(true, true, true, true, true, true),
    reports: createSectionAccess(true, true, true, true, true, true),
    activity: createSectionAccess(true, false, false, true, false, true),
    ai: createSectionAccess(true, false, false, false, false, false),
    hospitalServices: createSectionAccess(true, true, true, true, true, true),
    settings: createSectionAccess(true, true, true, true, true, false),
  },
  "نائب المدير": {
    ...buildEmptyPermissions(),
    cases: createSectionAccess(true, true, true, false, true, true),
    prisoners: createSectionAccess(true, true, true, false, true, true),
    finance: createSectionAccess(true, false, false, false, false, true),
    supplies: createSectionAccess(true, true, true, false, false, true),
    foodBaskets: createSectionAccess(true, false, false, false, false, true),
    reports: createSectionAccess(true, false, false, false, false, true),
    activity: createSectionAccess(true, false, false, false, false, true),
    ai: createSectionAccess(true, false, false, false, false, false),
  },
  محاسب: {
    ...buildEmptyPermissions(),
    finance: createSectionAccess(true, false, false, false, false, true),
    foodBaskets: createSectionAccess(true, false, false, false, false, true),
    reports: createSectionAccess(true, false, false, false, false, true),
    activity: createSectionAccess(true, false, false, false, false, true),
  },
  صيدلي: {
    ...buildEmptyPermissions(),
    cases: createSectionAccess(true, false, false, false, false, false),
    pharmacy: createSectionAccess(true, true, true, true, false, true),
  },
  إداري: {
    ...buildEmptyPermissions(),
    cases: createSectionAccess(true, true, true, false, false, false),
    prisoners: createSectionAccess(true, true, true, false, false, false),
    foodBaskets: createSectionAccess(true, true, true, false, false, false),
  },
};

export function isOwner(role: UserRole) {
  return role === OWNER_ROLE;
}

export function isSystemManager(role: UserRole) {
  return role === MANAGER_ROLE;
}

export function canManageSystem(role: UserRole) {
  return isSystemManager(role);
}

export function getDefaultPermissions(role: UserRole) {
  return rolePermissionMatrix[role];
}

export function getEffectivePermissions(
  role: UserRole,
  overrides: EmployeePermissionRecord[] = [],
) {
  let defaults = getDefaultPermissions(role);
  if (!defaults) {
    console.error(`Error: Unknown role "${role}" provided. Falling back to "إداري" permissions temporarily to prevent crash.`);
    defaults = getDefaultPermissions("إداري");
  }

  const merged: PermissionMap = {
    dashboard: { ...defaults.dashboard },
    cases: { ...defaults.cases },
    prisoners: { ...defaults.prisoners },
    employees: { ...defaults.employees },
    finance: { ...defaults.finance },
    pharmacy: { ...defaults.pharmacy },
    supplies: { ...defaults.supplies },
    foodBaskets: { ...defaults.foodBaskets },
    reports: { ...defaults.reports },
    activity: { ...defaults.activity },
    ai: { ...defaults.ai },
    hospitalServices: { ...defaults.hospitalServices },
    settings: { ...defaults.settings },
  };

  // مالك النظام له كامل الصلاحيات دائماً، وتُتجاهل أي تجاوزات (overrides) قد تكون محفوظة بالخطأ
  if (role === "مالك النظام") {
    return merged;
  }

  for (const permission of overrides) {
    if (!(permission.module in merged)) {
      continue;
    }

    merged[permission.module as AppSection] = {
      read: permission.canRead,
      create: permission.canCreate,
      update: permission.canUpdate,
      delete: permission.canDelete,
      approve: permission.canApprove,
      export: permission.canExport,
    };
  }

  return merged;
}

export function getAllowedSections(role: UserRole, overrides: EmployeePermissionRecord[] = []) {
  const permissions = getEffectivePermissions(role, overrides);
  return Object.entries(permissions)
    .filter(([, access]) => access.read)
    .map(([section]) => section as AppSection);
}

export function buildPermissionOverrides(
  role: UserRole,
  userId = 0,
): EmployeePermissionRecord[] {
  const permissions = getEffectivePermissions(role);
  const now = new Date().toISOString();

  return (Object.entries(permissions) as Array<[AppSection, SectionAccess]>).map(
    ([module, access], index) => ({
      id: index + 1,
      userId,
      module,
      canRead: access.read,
      canCreate: access.create,
      canUpdate: access.update,
      canDelete: access.delete,
      canApprove: access.approve,
      canExport: access.export,
      createdAt: now,
      updatedAt: now,
    }),
  );
}

export function permissionsToSections(role: UserRole) {
  return getAllowedSections(role);
}

export const permissionsMap = {
  "مالك النظام": permissionsToSections("مالك النظام"),
  "مدير النظام": permissionsToSections("مدير النظام"),
  "نائب المدير": permissionsToSections("نائب المدير"),
  محاسب: permissionsToSections("محاسب"),
  صيدلي: permissionsToSections("صيدلي"),
  إداري: permissionsToSections("إداري"),
};

export function canAccessSection(
  role: UserRole,
  section: AppSection,
  overrides: EmployeePermissionRecord[] = [],
) {
  if (section === "dashboard") {
    return true;
  }

  return getEffectivePermissions(role, overrides)[section].read;
}

export function canUserPerform(
  user: Pick<AppUser, "role"> & { permissions?: EmployeePermissionRecord[] },
  section: AppSection,
  action: PermissionAction,
) {
  return getEffectivePermissions(user.role, user.permissions ?? [])[section][action];
}
