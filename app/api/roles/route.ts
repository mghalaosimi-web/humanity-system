import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { actorHasPermissionKey, createOrUpdateRole, listRolesWithCounts, type PermissionKey } from "@/lib/user-access";

export const runtime = "nodejs";

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : "تعذر تنفيذ العملية على الدور.";
}

export async function GET(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.view"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض الأدوار." }, { status: 403 });
  }
  try {
    return jsonUtf8({ data: await listRolesWithCounts() });
  } catch (error) {
    return jsonUtf8({ error: normalizeError(error) }, { status: 500 });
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

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.create"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لإضافة دور." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as {
      name?: string;
      description?: string;
      permissionKeys?: PermissionKey[];
      isActive?: boolean;
    };

    if (!body.name?.trim()) {
      return jsonUtf8({ error: "اسم الدور مطلوب." }, { status: 400 });
    }

    const role = await createOrUpdateRole(
      {
        name: body.name,
        description: body.description ?? "",
        isActive: body.isActive !== false,
        permissionKeys: Array.isArray(body.permissionKeys) ? body.permissionKeys : [],
      },
      actor,
    );

    return jsonUtf8({ data: role }, { status: 201 });
  } catch (error) {
    return jsonUtf8({ error: normalizeError(error) }, { status: 400 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
