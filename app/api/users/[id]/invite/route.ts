import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createUserInvite } from "@/lib/user-invites";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) return actor;

  const permissionKeys = actor.permissionKeys ?? actor.mobilePermissions ?? [];
  if (!permissionKeys.includes("users.create") && !permissionKeys.includes("users.resetPassword") && actor.role !== "مالك النظام" && actor.role !== "مدير النظام") {
    return jsonUtf8({ error: "ليس لديك صلاحية لإنشاء رابط دعوة." }, { status: 403 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true, name: true, role: true },
  });
  if (!target) {
    return jsonUtf8({ error: "المستخدم غير موجود." }, { status: 404 });
  }

  const invitation = await createUserInvite({
    userId: target.id,
    type: "invite",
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
    details: `تم إنشاء رابط دعوة للمستخدم ${target.name}.`,
    newValues: { expiresAt: invitation.expiresAt, type: "invite" },
  });

  return jsonUtf8({
    data: {
      inviteLink: invitation.inviteLink,
      inviteExpiresAt: invitation.expiresAt,
    },
  });
}
