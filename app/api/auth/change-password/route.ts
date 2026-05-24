import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { buildSessionForUser, applySessionCookie } from "@/lib/session";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";
import type { AppSection } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) return actor;
  const body = (await request.json()) as { password?: string; confirmPassword?: string };
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  if (password.length < 8) {
    return jsonUtf8({ error: "كلمة المرور يجب ألا تقل عن 8 أحرف." }, { status: 400 });
  }
  if (password !== confirmPassword) {
    return jsonUtf8({ error: "كلمتا المرور غير متطابقتين." }, { status: 400 });
  }
  const updatedUser = await prisma.user.update({
    where: { id: actor.id },
    data: {
      password: await hashPassword(password),
      mustChangePassword: false,
      firstLoginCompleted: true,
      phoneVerified: true,
      accountStatus: actor.accountStatus === "نشط" ? "نشط" : "نشط",
    },
    include: { permissions: true },
  });
  await createAuditLog({
    action: "USER_PASSWORD_RESET",
    module: "users",
    entityType: "user",
    entityId: updatedUser.id,
    entityName: updatedUser.name,
    actor,
    details: `تم تحديث كلمة المرور للمستخدم ${updatedUser.name}.`,
  });
  const { cookieValue, expiresAt, session } = await buildSessionForUser({
    id: updatedUser.id,
    employeeNumber: updatedUser.employeeNumber,
    name: updatedUser.name,
    username: updatedUser.username,
    phone: updatedUser.phone,
    role: updatedUser.role,
    jobTitle: updatedUser.jobTitle,
    branch: updatedUser.branch,
    department: updatedUser.department,
    accountStatus: updatedUser.accountStatus,
    phoneVerified: updatedUser.phoneVerified,
    firstLoginCompleted: updatedUser.firstLoginCompleted,
    mustChangePassword: updatedUser.mustChangePassword,
    lastLoginAt: updatedUser.lastLoginAt?.toISOString() ?? null,
    profileImageUrl: updatedUser.profileImageUrl ?? null,
    permissions: updatedUser.permissions.map((permission) => ({
      id: permission.id,
      userId: permission.userId,
      module: permission.module as AppSection,
      canRead: permission.canRead,
      canCreate: permission.canCreate,
      canUpdate: permission.canUpdate,
      canDelete: permission.canDelete,
      canApprove: permission.canApprove,
      canExport: permission.canExport,
      createdAt: permission.createdAt.toISOString(),
      updatedAt: permission.updatedAt.toISOString(),
    })),
  });
  const permissionKeys = await getEffectivePermissionKeysForUser({
    id: updatedUser.id,
    role: updatedUser.role,
  });
  const response = jsonUtf8({
    ...session,
    permissionKeys,
    mobilePermissions: permissionKeys,
    allowedModules: Array.from(new Set(permissionKeys.filter((key) => key.endsWith(".view")).map((key) => key.split(".")[0]))),
  });
  applySessionCookie(response, cookieValue, expiresAt);
  return response;
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
