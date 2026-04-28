import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, requireApiAccess } from "@/lib/guards";
import { canUserPerform } from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validators/user";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function mapPermission(permission: {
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
}) {
  return {
    ...permission,
    createdAt: permission.createdAt.toISOString(),
    updatedAt: permission.updatedAt.toISOString(),
  };
}

function mapUser(user: {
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
  permissions: Array<{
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
  }>;
}) {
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
    permissions: user.permissions.map(mapPermission),
  };
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  const parsed = userUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات الموظف غير صالحة." },
      { status: 400 },
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { id: numericId },
    include: { permissions: true },
  });

  if (!existingUser) {
    return NextResponse.json({ message: "الموظف غير موجود." }, { status: 404 });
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
    return NextResponse.json(
      { message: "ليس لديك صلاحية لتعديل هذا الحساب." },
      { status: 403 },
    );
  }

  const payload = parsed.data;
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
      include: {
        permissions: true,
      },
    });

    return NextResponse.json(mapUser(updatedUser));
  } catch (error) {
    console.error("Database error during update:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء التحديث في قاعدة البيانات." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "users", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  try {
    await prisma.user.delete({
      where: { id: numericId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Database error during delete:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء الحذف من قاعدة البيانات. يرجى التأكد من الاتصال." },
      { status: 500 }
    );
  }
}
