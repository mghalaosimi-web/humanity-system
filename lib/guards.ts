import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPermissionOverrides, canUserPerform, isSystemManager } from "@/lib/permissions";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";
import { isEmergencyModeActiveForOwner } from "@/lib/system-settings-server";
import type { AppSection, UserRole } from "@/types/auth";

export type ApiAction = "read" | "create" | "update" | "delete" | "approve" | "export";
export type ApiResource =
  | "users"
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
  return NextResponse.json({ message }, { status: 401 });
}

function forbidden(message = "ليست لديك صلاحية للوصول إلى هذه العملية.") {
  return NextResponse.json({ message }, { status: 403 });
}

function mapResourceToSection(resource: ApiResource, entityType?: string | null): AppSection | null {
  if (resource === "attachments") {
    if (entityType === "case") return "cases";
    if (entityType === "prisoner") return "prisoners";
    if (entityType === "employee") return "employees";
    return null;
  }

  if (resource === "users") return "employees";
  return resource;
}

export async function getAuthenticatedUser(request: NextRequest, options: GuardOptions = {}) {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const claims = await decodeSessionCookie(cookieValue);

  if (!claims) {
    return unauthorized();
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    include: {
      permissions: true,
    },
  });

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
      createdAt: new Date(permission.createdAt),
      updatedAt: new Date(permission.updatedAt),
    }));
  }

  return user;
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
