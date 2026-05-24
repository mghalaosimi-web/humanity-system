import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { mapStatusKeyToValue } from "@/lib/user-status";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) return actor;
  const permissionKeys = actor.permissionKeys ?? actor.mobilePermissions ?? [];
  if (!permissionKeys.includes("users.changeStatus") && actor.role !== "مالك النظام" && actor.role !== "مدير النظام") {
    return jsonUtf8({ error: "ليس لديك صلاحية لتغيير حالة الحساب." }, { status: 403 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  const body = (await request.json()) as { status?: string };
  const target = await prisma.user.findUnique({
    where: { id: numericId },
    select: { id: true, name: true, role: true, accountStatus: true },
  });
  if (!target) {
    return jsonUtf8({ error: "المستخدم غير موجود." }, { status: 404 });
  }
  if (target.role === "مالك النظام") {
    return jsonUtf8({ error: "لا يمكن تغيير حالة مالك النظام." }, { status: 403 });
  }
  if (target.role === "مدير النظام" && actor.role !== "مالك النظام" && actor.role !== "مدير النظام") {
    return jsonUtf8({ error: "لا يمكن تغيير حالة مدير النظام من هذا الحساب." }, { status: 403 });
  }
  if (actor.id === target.id && String(body.status) !== "active") {
    return jsonUtf8({ error: "لا يمكن للمستخدم قفل نفسه أو إيقاف نفسه." }, { status: 400 });
  }
  const nextStatus = mapStatusKeyToValue(body.status || "");
  const updated = await prisma.user.update({
    where: { id: target.id },
    data: { accountStatus: nextStatus },
    select: {
      id: true,
      name: true,
      role: true,
      accountStatus: true,
    },
  });
  await createAuditLog({
    action:
      body.status === "locked"
        ? "USER_LOCKED"
        : body.status === "active" && target.accountStatus.includes("مقفل")
          ? "USER_UNLOCKED"
          : "USER_STATUS_CHANGED",
    module: "users",
    entityType: "user",
    entityId: updated.id,
    entityName: updated.name,
    actor,
    details: `تم تغيير حالة المستخدم ${updated.name} إلى ${updated.accountStatus}.`,
    oldValues: { accountStatus: target.accountStatus },
    newValues: { accountStatus: updated.accountStatus },
  });
  return jsonUtf8({ data: updated });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PATCH:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
