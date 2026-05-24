import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import {
  actorHasAnyPermissionKey,
  enrichUserPermissionsPayload,
  resetUserPermissionsToRole,
  saveUserPermissionOverride,
  type PermissionKey,
} from "@/lib/user-access";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canManage = await actorHasAnyPermissionKey(actor, [
    "users.managePermissions",
    "roles.view",
    "roles.edit",
  ]);
  if (!canManage) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض صلاحيات المستخدم." }, { status: 403 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return jsonUtf8({ error: "معرف المستخدم غير صالح." }, { status: 400 });
  }
  try {
    const targetUser = await prisma.user.findUnique({
      where: { id: numericId },
      select: { id: true, role: true, name: true },
    });
    if (!targetUser) {
      return jsonUtf8({ error: "المستخدم غير موجود." }, { status: 404 });
    }

    const payload = await enrichUserPermissionsPayload(targetUser);
    return jsonUtf8({ data: payload });
  } catch (error) {
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر تحميل صلاحيات المستخدم." },
      { status: 400 },
    );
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
