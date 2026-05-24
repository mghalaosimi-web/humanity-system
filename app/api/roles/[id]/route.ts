import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import {
  actorHasPermissionKey,
  createOrUpdateRole,
  findRoleDefinitionById,
  listRolesWithCounts,
  setRoleActiveState,
  type PermissionKey,
} from "@/lib/user-access";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : "تعذر تنفيذ العملية على الدور.";
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.view"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض الدور." }, { status: 403 });
  }
  const { id } = await context.params;
  const roles = await listRolesWithCounts();
  const role = roles.find((item) => item.id === id) ?? null;
  if (!role) {
    return jsonUtf8({ error: "الدور غير موجود." }, { status: 404 });
  }
  return jsonUtf8({ data: role });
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
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.edit"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لتعديل الدور." }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const role = await findRoleDefinitionById(id);
    if (!role) {
      return jsonUtf8({ error: "الدور غير موجود." }, { status: 404 });
    }
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      permissionKeys?: PermissionKey[];
      isActive?: boolean;
    };

    const updatedRole = await createOrUpdateRole(
      {
        id,
        name: body.name?.trim() || role.name,
        description: body.description ?? role.description,
        isActive: body.isActive ?? role.isActive,
        permissionKeys: Array.isArray(body.permissionKeys) ? body.permissionKeys : role.permissionKeys,
      },
      actor,
    );

    return jsonUtf8({ data: updatedRole });
  } catch (error) {
    return jsonUtf8({ error: normalizeError(error) }, { status: 400 });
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
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.delete"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لتعطيل الدور." }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const role = await setRoleActiveState(id, false, actor);
    return jsonUtf8({ data: role });
  } catch (error) {
    return jsonUtf8({ error: normalizeError(error) }, { status: 400 });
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
