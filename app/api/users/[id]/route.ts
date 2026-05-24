import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser, requireApiAccess } from "@/lib/guards";
import { canUserPerform } from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { MANAGER_ROLE, OWNER_ROLE } from "@/lib/permissions";
import { getActiveInviteSummary } from "@/lib/user-invites";
import {
  actorHasAnyPermissionKey,
  enrichUserPermissionsPayload,
  resetUserPermissionsToRole,
  saveUserPermissionOverride,
  type PermissionKey,
} from "@/lib/user-access";
import { userUpdateSchema } from "@/lib/validators/user";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

type RawPermission = {
  id: number;
  userId: number;
  module: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type RawUser = {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  phone: string;
  email: string | null;
  role: string;
  jobTitle: string;
  branch: string;
  department: string;
  employmentStatus: string;
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  approvalNotes: string | null;
  notes: string | null;
  profileImageUrl: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  permissions: RawPermission[];
};

function mapPermission(permission: RawPermission) {
  return {
    id: permission.id,
    userId: permission.userId,
    module: permission.module,
    canRead: permission.canRead,
    canCreate: permission.canCreate,
    canUpdate: permission.canUpdate,
    canDelete: permission.canDelete,
    canApprove: permission.canApprove,
    canExport: permission.canExport,
    createdAt: permission.createdAt.toISOString(),
    updatedAt: permission.updatedAt.toISOString(),
  };
}

function mapUser(user: RawUser) {
  const permissions = user.permissions.map(mapPermission);
  const readableModules = permissions.filter((permission) => permission.canRead).map((permission) => permission.module);

  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle,
    branch: user.branch,
    department: user.department,
    employmentStatus: user.employmentStatus,
    accountStatus: user.accountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    approvalNotes: user.approvalNotes,
    notes: user.notes,
    profileImageUrl: user.profileImageUrl,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    permissions,
    permissionsSummary: {
      modulesCount: permissions.length,
      readableModules,
      readableCount: readableModules.length,
    },
  };
}

function normalizeUserError() {
  return "تعذر تحميل بيانات المستخدم حاليًا.";
}

function findUserById(numericId: number) {
  return prisma.user.findUnique({
    where: { id: numericId },
    select: {
      id: true,
      employeeNumber: true,
      name: true,
      username: true,
      phone: true,
      email: true,
      role: true,
      jobTitle: true,
      branch: true,
      department: true,
      employmentStatus: true,
      accountStatus: true,
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: true,
      approvalNotes: true,
      notes: true,
      profileImageUrl: true,
      createdAt: true,
      lastLoginAt: true,
      permissions: {
        orderBy: { module: "asc" },
        select: {
          id: true,
          userId: true,
          module: true,
          canRead: true,
          canCreate: true,
          canUpdate: true,
          canDelete: true,
          canApprove: true,
          canExport: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canViewUsers = canUserPerform(
    actor as unknown as Parameters<typeof canUserPerform>[0],
    "employees",
    "read",
  );
  const canViewOwnAllowances = await actorHasAnyPermissionKey(actor, ["employeeAllowances.viewOwn"]);
  if (!canViewUsers && !(actor.id === numericId && canViewOwnAllowances)) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض هذا المستخدم." }, { status: 403 });
  }
  try {
    const [user, recentActivity] = await prisma.$transaction([
      findUserById(numericId),
      prisma.auditLog.findMany({
        where: { actorId: numericId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          action: true,
          module: true,
          entityId: true,
          entityName: true,
          details: true,
          actorId: true,
          actorName: true,
          actorRole: true,
          createdAt: true,
        },
      }),
    ]);

    if (!user) {
      return jsonUtf8({ error: "المستخدم غير موجود." }, { status: 404 });
    }

    const inviteSummary = await getActiveInviteSummary(numericId);

    return jsonUtf8({
      data: {
        ...mapUser(user),
        ...(await enrichUserPermissionsPayload({ id: user.id, role: user.role, name: user.name })),
        inviteSummary,
        recentActivity: recentActivity.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("Error fetching user details:", error);
    return jsonUtf8({ error: normalizeUserError() }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ message: "معرف غير صحيح." }, { status: 400 });
  }
  const parsed = userUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonUtf8(
      { message: parsed.error.issues[0]?.message ?? "بيانات المستخدم غير صالحة." },
      { status: 400 },
    );
  }
  const existingUser = await prisma.user.findUnique({
    where: { id: numericId },
    include: { permissions: true },
  });
  if (!existingUser) {
    return jsonUtf8({ message: "المستخدم غير موجود." }, { status: 404 });
  }
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canManageUsers = canUserPerform(
    actor as unknown as Parameters<typeof canUserPerform>[0],
    "employees",
    "update",
  );
  const isSelfUpdate = actor.id === numericId;
  const isOnboardingSafeUpdate =
    isSelfUpdate &&
    (actor.accountStatus === "جديد" ||
      actor.accountStatus === "بانتظار التحقق" ||
      actor.accountStatus === "بانتظار موافقة مدير النظام");
  if (!canManageUsers && !isOnboardingSafeUpdate) {
    return jsonUtf8(
      { message: "ليس لديك صلاحية لتعديل هذا الحساب." },
      { status: 403 },
    );
  }
  if (existingUser.role === "مالك النظام" && actor.role !== "مالك النظام") {
    return jsonUtf8({ message: "لا يمكن تعديل بيانات مالك النظام من هذا الحساب." }, { status: 403 });
  }
  if (
    existingUser.role === "مدير النظام" &&
    actor.role !== "مالك النظام" &&
    actor.role !== "مدير النظام"
  ) {
    return jsonUtf8({ message: "لا يمكن تعديل بيانات مدير النظام من هذا الحساب." }, { status: 403 });
  }
  const payload = parsed.data;
  const requestedUsername = payload.username?.trim().toLowerCase();
  const usernameChanged =
    typeof requestedUsername === "string" &&
    requestedUsername.length > 0 &&
    requestedUsername !== existingUser.username;
  const updateData: Record<string, unknown> = {
    name: payload.name?.trim() ?? existingUser.name,
    phone: payload.phone?.trim() ?? existingUser.phone,
    email: payload.email === undefined ? existingUser.email : payload.email?.trim() || null,
    profileImageUrl:
      payload.profileImageUrl === undefined
        ? existingUser.profileImageUrl
        : payload.profileImageUrl?.trim() || null,
    notes: payload.notes === undefined ? existingUser.notes : payload.notes?.trim() || null,
  };
  if (usernameChanged) {
    const canEditUsername = actor.role === OWNER_ROLE || actor.role === MANAGER_ROLE;
    if (!canEditUsername) {
      return jsonUtf8(
        { message: "تعديل اسم المستخدم متاح لمالك النظام أو مدير النظام فقط." },
        { status: 403 },
      );
    }

    const duplicateUser = await prisma.user.findUnique({
      where: { username: requestedUsername },
      select: { id: true },
    });

    if (duplicateUser && duplicateUser.id !== numericId) {
      return jsonUtf8({ message: "اسم المستخدم مستخدم بالفعل." }, { status: 409 });
    }

    updateData.username = requestedUsername;
  }
  if (canManageUsers) {
    updateData.role = payload.role ?? existingUser.role;
    updateData.jobTitle = payload.jobTitle?.trim() ?? existingUser.jobTitle;
    updateData.branch = payload.branch?.trim() ?? existingUser.branch;
    updateData.department = payload.department?.trim() ?? existingUser.department;
    updateData.employmentStatus = payload.employmentStatus ?? existingUser.employmentStatus;
    updateData.accountStatus = payload.accountStatus ?? existingUser.accountStatus;
    updateData.phoneVerified = payload.phoneVerified ?? existingUser.phoneVerified;
    updateData.firstLoginCompleted =
      payload.firstLoginCompleted ?? existingUser.firstLoginCompleted;
    updateData.mustChangePassword =
      payload.mustChangePassword ?? existingUser.mustChangePassword;
    updateData.approvalNotes =
      payload.approvalNotes === undefined
        ? existingUser.approvalNotes
        : payload.approvalNotes?.trim() || null;
  } else {
    updateData.jobTitle = payload.jobTitle?.trim() ?? existingUser.jobTitle;
    updateData.branch = payload.branch?.trim() ?? existingUser.branch;
    updateData.department = payload.department?.trim() ?? existingUser.department;
    updateData.firstLoginCompleted =
      payload.firstLoginCompleted ?? existingUser.firstLoginCompleted;
    updateData.mustChangePassword =
      payload.mustChangePassword ?? existingUser.mustChangePassword;
    updateData.phoneVerified = existingUser.phoneVerified;
    updateData.accountStatus = existingUser.phoneVerified
      ? "بانتظار موافقة مدير النظام"
      : "بانتظار التحقق";
  }
  if (payload.password?.trim()) {
    updateData.password = await hashPassword(payload.password.trim());
  }
  const permissionsPayload = Array.isArray(payload.permissions) ? payload.permissions : null;
  try {
    const updatedUser = await prisma.user.update({
      where: { id: numericId },
      data: {
        ...updateData,
        permissions: canManageUsers && permissionsPayload
          ? {
              deleteMany: {},
              create: permissionsPayload.map((permission) => ({
                module: permission.module,
                canRead: permission.canRead,
                canCreate: permission.canCreate,
                canUpdate: permission.canUpdate,
                canDelete: permission.canDelete,
                canApprove: permission.canApprove,
                canExport: permission.canExport,
              })),
            }
          : undefined,
      },
      select: {
        id: true,
        employeeNumber: true,
        name: true,
        username: true,
        phone: true,
        email: true,
        role: true,
        jobTitle: true,
        branch: true,
        department: true,
        employmentStatus: true,
        accountStatus: true,
        phoneVerified: true,
        firstLoginCompleted: true,
        mustChangePassword: true,
        approvalNotes: true,
        notes: true,
        profileImageUrl: true,
        createdAt: true,
        lastLoginAt: true,
        permissions: {
          orderBy: { module: "asc" },
          select: {
            id: true,
            userId: true,
            module: true,
            canRead: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true,
            canApprove: true,
            canExport: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    await createAuditLog({
      action: "USER_UPDATED",
      module: "users",
      entityType: "user",
      entityId: updatedUser.id,
      entityName: updatedUser.name,
      actor,
      details: usernameChanged
        ? `تم تحديث اسم المستخدم للحساب ${updatedUser.name}.`
        : `تم تحديث بيانات المستخدم ${updatedUser.name}.`,
      oldValues: {
        name: existingUser.name,
        email: existingUser.email,
        phone: existingUser.phone,
        username: existingUser.username,
        department: existingUser.department,
        jobTitle: existingUser.jobTitle,
        accountStatus: existingUser.accountStatus,
      },
      newValues: {
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        username: updatedUser.username,
        department: updatedUser.department,
        jobTitle: updatedUser.jobTitle,
        accountStatus: updatedUser.accountStatus,
      },
    });

    return jsonUtf8({ data: mapUser(updatedUser) });
  } catch (error) {
    console.error("Database error during update:", error);
    return jsonUtf8(
      { message: "حدث خطأ أثناء تحديث بيانات المستخدم." },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "users", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ message: "معرف غير صحيح." }, { status: 400 });
  }
  try {
    await prisma.user.delete({
      where: { id: numericId },
    });

    return jsonUtf8({ ok: true });
  } catch (error) {
    console.error("Database error during delete:", error);
    return jsonUtf8(
      { message: "حدث خطأ أثناء حذف المستخدم من قاعدة البيانات." },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canManage = await actorHasAnyPermissionKey(actor, [
    "users.managePermissions",
    "roles.edit",
  ]);
  if (!canManage) {
    return jsonUtf8({ error: "ليس لديك صلاحية لتعديل صلاحيات المستخدم." }, { status: 403 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  try {
    const body = (await request.json()) as {
      grants?: PermissionKey[];
      revokes?: PermissionKey[];
      resetToRole?: boolean;
    };

    if (body.resetToRole) {
      const result = await resetUserPermissionsToRole(numericId, actor);
      return jsonUtf8({ data: result });
    }

    const result = await saveUserPermissionOverride(
      {
        userId: numericId,
        grants: Array.isArray(body.grants) ? body.grants : [],
        revokes: Array.isArray(body.revokes) ? body.revokes : [],
      },
      actor,
    );

    return jsonUtf8({ data: result });
  } catch (error) {
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر حفظ صلاحيات المستخدم." },
      { status: 400 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PATCH:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
