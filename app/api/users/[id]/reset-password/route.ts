import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { createUserInvite } from "@/lib/user-invites";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) return actor;
  const permissionKeys = actor.permissionKeys ?? actor.mobilePermissions ?? [];
  if (!permissionKeys.includes("users.resetPassword") && actor.role !== "مالك النظام" && actor.role !== "مدير النظام") {
    return jsonUtf8({ error: "ليس لديك صلاحية لإعادة تعيين كلمة المرور." }, { status: 403 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  const body = (await request.json()) as { mode?: "temporary" | "invite"; temporaryPassword?: string };
  const target = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true, name: true, role: true },
  });
  if (!target) {
    return jsonUtf8({ error: "المستخدم غير موجود." }, { status: 404 });
  }
  if (target.role === "مالك النظام" && actor.role !== "مالك النظام") {
    return jsonUtf8({ error: "لا يمكن تعديل كلمة مرور مالك النظام." }, { status: 403 });
  }
  if (body.mode === "invite") {
    const invitation = await createUserInvite({
      userId: target.id,
      type: "reset",
      createdById: actor.id,
    });

    await prisma.user.update({
      where: { id: target.id },
      data: {
        accountStatus: "بانتظار التفعيل",
      },
    });

    await createAuditLog({
      action: "USER_INVITE_CREATED",
      module: "users",
      entityType: "user",
      entityId: target.id,
      entityName: target.name,
      actor,
      details: `تم إنشاء رابط إعادة تعيين للمستخدم ${target.name}.`,
      newValues: { expiresAt: invitation.expiresAt, type: "reset" },
    });

    return jsonUtf8({
      data: {
        mode: "invite",
        inviteLink: invitation.inviteLink,
        inviteExpiresAt: invitation.expiresAt,
      },
    });
  }
  const temporaryPassword = String(body.temporaryPassword || "").trim();
  if (temporaryPassword.length < 8) {
    return jsonUtf8({ error: "كلمة المرور المؤقتة يجب ألا تقل عن 8 أحرف." }, { status: 400 });
  }
  await prisma.user.update({
    where: { id: target.id },
    data: {
      password: await hashPassword(temporaryPassword),
      mustChangePassword: true,
      firstLoginCompleted: true,
      phoneVerified: true,
      accountStatus: "نشط",
    },
  });
  await createAuditLog({
    action: "USER_PASSWORD_RESET",
    module: "users",
    entityType: "user",
    entityId: target.id,
    entityName: target.name,
    actor,
    details: `تمت إعادة تعيين كلمة مرور المستخدم ${target.name}.`,
  });
  return jsonUtf8({ data: { mode: "temporary", ok: true } });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
