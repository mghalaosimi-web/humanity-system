import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { buildPermissionOverrides, canUserPerform, isSystemManager } from "@/lib/permissions";
import { SESSION_COOKIE_NAME, verifyDatabaseSession } from "@/lib/session";
import { isEmergencyModeActiveForOwner } from "@/lib/system-settings-server";
import type { AppSection, UserRole } from "@/types/auth";

export type ApiAction = "read" | "create" | "update" | "delete" | "approve" | "export";
export type ApiResource =
  | "users"
  | "patients"
  | "cases"
  | "prisoners"
  | "finance"
  | "pharmacy"
  | "supplies"
  | "foodBaskets"
  | "reports"
  | "activity"
  | "ai"
  | "hospitalServices"
  | "settings"
  | "attachments";

type GuardOptions = {
  allowPending?: boolean;
};

function unauthorized(message = "يجب تسجيل الدخول أولًا.") {
  return jsonUtf8({ message }, { status: 401 });
}

function forbidden(message = "ليست لديك صلاحية للوصول إلى هذه العملية.") {
  return jsonUtf8({ message }, { status: 403 });
}

function mapResourceToSection(resource: ApiResource, entityType?: string | null): AppSection | null {
  if (resource === "attachments") {
    if (entityType === "patient") return "patients";
    if (entityType === "case") return "cases";
    if (entityType === "prisoner") return "prisoners";
    if (entityType === "employee") return "employees";
    if (entityType === "beneficiary") return "foodBaskets";
    if (entityType === "pharmacy") return "pharmacy";
    return null;
  }

  if (resource === "users") return "employees";
  return resource;
}

export async function getAuthenticatedUser(request: NextRequest, options: GuardOptions = {}) {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await verifyDatabaseSession(cookieValue);

  if (!user) {
    return unauthorized("الجلسة غير صالحة أو المستخدم غير موجود.");
  }

  if (!options.allowPending) {
    const isOperational =
      user.accountStatus === "نشط" &&
      user.phoneVerified &&
      user.firstLoginCompleted &&
      !user.mustChangePassword;

    if (!isOperational) {
      return forbidden("الحساب غير مفعل للتشغيل حاليًا.");
    }
  } else if (user.accountStatus === "مرفوض" || user.accountStatus === "موقوف") {
    return forbidden("الحساب غير مسموح له بالاستمرار.");
  }

  if (user.role === "مالك النظام" && (await isEmergencyModeActiveForOwner(user.id))) {
    user.permissions = buildPermissionOverrides("مدير النظام", user.id).map((permission) => ({
      id: permission.id,
      userId: permission.userId,
      module: permission.module,
      canRead: permission.canRead,
      canCreate: permission.canCreate,
      canUpdate: permission.canUpdate,
      canDelete: permission.canDelete,
      canApprove: permission.canApprove,
      canExport: permission.canExport,
      createdAt: new Date(permission.createdAt).toISOString(),
      updatedAt: new Date(permission.updatedAt).toISOString(),
    }));
  }

  return user;
}

export async function requireAuth(request: NextRequest, options: GuardOptions = {}) {
  return getAuthenticatedUser(request, options);
}

export async function requireApiAccess(
  request: NextRequest,
  resource: ApiResource,
  action: ApiAction,
  options: GuardOptions = {},
) {
  const user = await getAuthenticatedUser(request, options);
  if (user instanceof NextResponse) {
    return user;
  }

  const section = mapResourceToSection(resource);
  if (!section) {
    return forbidden("المورد المطلوب غير مسموح.");
  }

  if (!canUserPerform(user as unknown as Parameters<typeof canUserPerform>[0], section, action)) {
    return forbidden();
  }

  return user;
}

export async function requireManagerAccess(request: NextRequest, options: GuardOptions = {}) {
  const user = await getAuthenticatedUser(request, options);
  if (user instanceof NextResponse) {
    return user;
  }

  const emergencyOwner =
    user.role === "مالك النظام" && (await isEmergencyModeActiveForOwner(user.id));

  if (!isSystemManager(user.role as UserRole) && !emergencyOwner) {
    return forbidden("هذه العملية متاحة لمدير النظام فقط.");
  }

  return user;
}

export async function requireAttachmentAccess(
  request: NextRequest,
  action: ApiAction,
  entityType?: string | null,
  options: GuardOptions = {},
) {
  const user = await getAuthenticatedUser(request, options);
  if (user instanceof NextResponse) {
    return user;
  }

  const section = mapResourceToSection("attachments", entityType);
  if (!section) {
    return forbidden("نوع المرفق غير مسموح.");
  }

  if (!canUserPerform(user as unknown as Parameters<typeof canUserPerform>[0], section, action)) {
    return forbidden();
  }

  return user;
}
