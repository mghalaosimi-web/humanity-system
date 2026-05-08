import type {
  AppSection,
  AppUser,
  EmployeePermissionRecord,
  PermissionAction,
  UserRole,
} from "@/types/auth";
import { USER_ROLES } from "@/types/auth";

export const OWNER_ROLE = USER_ROLES[0];
export const MANAGER_ROLE = USER_ROLES[1];

export const SECTION_LABELS: Record<AppSection, string> = {
  dashboard: "الرئيسية",
  patients: "المرضى والحالات الطبية",
  cases: "تقرير الحالات",
  prisoners: "السجناء",
  employees: "المستخدمون",
  finance: "المالية",
  pharmacy: "الصيدلية",
  supplies: "المستلزمات الطبية",
  foodBaskets: "السلال الغذائية",
  attachments: "المرفقات",
  reports: "التقارير",
  activity: "سجل النشاط",
  chat: "المحادثات",
  ai: "المساعد الذكي",
  hospitalServices: "تعريف الخدمات الطبية",
  settings: "الإعدادات",
  workflow: "سير العمل",
};

export const SECTION_PATHS: Record<AppSection, string> = {
  dashboard: "/",
  patients: "/patients",
  cases: "/cases",
  prisoners: "/prisoners",
  employees: "/employees",
  finance: "/finance",
  pharmacy: "/pharmacy",
  supplies: "/supplies",
  foodBaskets: "/food-baskets",
  attachments: "/attachments",
  reports: "/reports",
  activity: "/activity",
  chat: "/chat",
  ai: "/ai",
  hospitalServices: "/hospital-services",
  settings: "/settings",
  workflow: "/workflow",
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
    dashboard: createSectionAccess(true),
    patients: { ...emptySectionAccess },
    cases: { ...emptySectionAccess },
    prisoners: { ...emptySectionAccess },
    employees: { ...emptySectionAccess },
    finance: { ...emptySectionAccess },
    pharmacy: { ...emptySectionAccess },
    supplies: { ...emptySectionAccess },
    foodBaskets: { ...emptySectionAccess },
    attachments: { ...emptySectionAccess },
    reports: { ...emptySectionAccess },
    activity: { ...emptySectionAccess },
    chat: { ...emptySectionAccess },
    ai: { ...emptySectionAccess },
    hospitalServices: { ...emptySectionAccess },
    settings: { ...emptySectionAccess },
    workflow: { ...emptySectionAccess },
  };
}

export const rolePermissionMatrix: Record<UserRole, PermissionMap> = {
  [OWNER_ROLE]: {
    dashboard: createSectionAccess(true, true, true, true, true, true),
    patients: createSectionAccess(true, true, true, true, true, true),
    cases: createSectionAccess(true, true, true, true, true, true),
    prisoners: createSectionAccess(true, true, true, true, true, true),
    employees: createSectionAccess(true, true, true, true, true, true),
    finance: createSectionAccess(true, true, true, true, true, true),
    pharmacy: createSectionAccess(true, true, true, true, true, true),
    supplies: createSectionAccess(true, true, true, true, true, true),
    foodBaskets: createSectionAccess(true, true, true, true, true, true),
    attachments: createSectionAccess(true, true, true, true, true, true),
    reports: createSectionAccess(true, true, true, true, true, true),
    activity: createSectionAccess(true, true, true, true, true, true),
    chat: createSectionAccess(true, true, true, true, true, true),
    ai: createSectionAccess(true, true, true, true, true, true),
    hospitalServices: createSectionAccess(true, true, true, true, true, true),
    settings: createSectionAccess(true, true, true, true, true, true),
    workflow: createSectionAccess(true, true, true, true, true, true),
  },
  [MANAGER_ROLE]: {
    ...buildEmptyPermissions(),
    patients: createSectionAccess(true, true, true, true, true, true),
    cases: createSectionAccess(true, true, true, true, true, true),
    prisoners: createSectionAccess(true, true, true, true, true, true),
    employees: createSectionAccess(true, true, true, true, true, true),
    finance: createSectionAccess(true, true, true, true, true, true),
    pharmacy: createSectionAccess(true, true, true, true, true, true),
    supplies: createSectionAccess(true, true, true, true, true, true),
    foodBaskets: createSectionAccess(true, true, true, true, true, true),
    attachments: createSectionAccess(true, true, true, true, true, true),
    reports: createSectionAccess(true, true, true, true, true, true),
    activity: createSectionAccess(true, false, false, true, false, true),
    chat: createSectionAccess(true, true, true, true, false, false),
    ai: createSectionAccess(true, false, false, false, false, false),
    hospitalServices: createSectionAccess(true, true, true, true, true, true),
    settings: createSectionAccess(true, true, true, true, true, false),
    workflow: createSectionAccess(true, true, true, true, true, false),
  },
  [USER_ROLES[2]]: {
    ...buildEmptyPermissions(),
    patients: createSectionAccess(true, true, true, false, true, true),
    cases: createSectionAccess(true, true, true, false, true, true),
    prisoners: createSectionAccess(true, true, true, false, true, true),
    finance: createSectionAccess(true, false, false, false, false, true),
    supplies: createSectionAccess(true, true, true, false, false, true),
    foodBaskets: createSectionAccess(true, false, false, false, false, true),
    reports: createSectionAccess(true, false, false, false, false, true),
    activity: createSectionAccess(true, false, false, false, false, true),
    chat: createSectionAccess(true, true, true, false, false, false),
    ai: createSectionAccess(true, false, false, false, false, false),
    attachments: createSectionAccess(true, true, true, false, false, false),
    workflow: createSectionAccess(true, false, false, false, true, false),
  },
  [USER_ROLES[3]]: {
    ...buildEmptyPermissions(),
    patients: createSectionAccess(true, false, false, false, false, true),
    finance: createSectionAccess(true, false, false, false, false, true),
    reports: createSectionAccess(true, false, false, false, false, true),
    activity: createSectionAccess(true, false, false, false, false, true),
    attachments: createSectionAccess(true, false, false, false, false, false),
  },
  [USER_ROLES[4]]: {
    ...buildEmptyPermissions(),
    patients: createSectionAccess(true, false, false, false, false, false),
    cases: createSectionAccess(true, false, false, false, false, false),
    pharmacy: createSectionAccess(true, true, true, true, false, true),
  },
  [USER_ROLES[5]]: {
    ...buildEmptyPermissions(),
    patients: createSectionAccess(true, true, true, false, false, false),
    cases: createSectionAccess(true, true, true, false, false, false),
    prisoners: createSectionAccess(true, true, true, false, false, false),
    foodBaskets: createSectionAccess(true, true, true, false, false, false),
    attachments: createSectionAccess(true, true, true, false, false, false),
    chat: createSectionAccess(true, true, true, false, false, false),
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
  return rolePermissionMatrix[role] ?? rolePermissionMatrix[USER_ROLES[5]];
}

function buildPermissionsFromAllowedModules(allowedModules: AppSection[] = []): PermissionMap {
  const permissions = buildEmptyPermissions();

  for (const section of allowedModules) {
    if (!(section in permissions)) {
      continue;
    }

    permissions[section] = createSectionAccess(true);
  }

  return permissions;
}

export function getEffectivePermissions(
  role: UserRole,
  overrides: EmployeePermissionRecord[] = [],
  allowedModules: AppSection[] = [],
) {
  const defaults = getDefaultPermissions(role);

  const merged: PermissionMap = {
    dashboard: { ...defaults.dashboard },
    patients: { ...defaults.patients },
    cases: { ...defaults.cases },
    prisoners: { ...defaults.prisoners },
    employees: { ...defaults.employees },
    finance: { ...defaults.finance },
    pharmacy: { ...defaults.pharmacy },
    supplies: { ...defaults.supplies },
    foodBaskets: { ...defaults.foodBaskets },
    attachments: { ...defaults.attachments },
    reports: { ...defaults.reports },
    activity: { ...defaults.activity },
    chat: { ...defaults.chat },
    ai: { ...defaults.ai },
    hospitalServices: { ...defaults.hospitalServices },
    settings: { ...defaults.settings },
    workflow: { ...defaults.workflow },
  };

  if (role === OWNER_ROLE) {
    return merged;
  }

  if (overrides.length > 0) {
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

  if (allowedModules.length > 0) {
    return {
      ...merged,
      ...buildPermissionsFromAllowedModules(allowedModules),
    };
  }

  return merged;
}

type UserPermissionContext = Pick<AppUser, "role"> & {
  permissions?: EmployeePermissionRecord[];
  allowedModules?: AppSection[];
};

export function getAllowedSections(
  role: UserRole,
  overrides: EmployeePermissionRecord[] = [],
  allowedModules: AppSection[] = [],
) {
  const permissions = getEffectivePermissions(role, overrides, allowedModules);
  return (Object.entries(permissions) as Array<[AppSection, SectionAccess]>)
    .filter(([, access]) => access.read)
    .map(([section]) => section);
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
  [OWNER_ROLE]: permissionsToSections(OWNER_ROLE),
  [MANAGER_ROLE]: permissionsToSections(MANAGER_ROLE),
  [USER_ROLES[2]]: permissionsToSections(USER_ROLES[2]),
  [USER_ROLES[3]]: permissionsToSections(USER_ROLES[3]),
  [USER_ROLES[4]]: permissionsToSections(USER_ROLES[4]),
  [USER_ROLES[5]]: permissionsToSections(USER_ROLES[5]),
};

export function canAccessSection(
  role: UserRole,
  section: AppSection,
  overrides: EmployeePermissionRecord[] = [],
  allowedModules: AppSection[] = [],
) {
  if (section === "dashboard") {
    return true;
  }

  return getEffectivePermissions(role, overrides, allowedModules)[section].read;
}

export function canUserPerform(
  user: UserPermissionContext,
  section: AppSection,
  action: PermissionAction,
) {
  return getEffectivePermissions(
    user.role,
    user.permissions ?? [],
    user.allowedModules ?? [],
  )[section][action];
}
