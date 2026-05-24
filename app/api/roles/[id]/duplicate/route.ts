import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { actorHasPermissionKey, duplicateRoleDefinition } from "@/lib/user-access";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (!(await actorHasPermissionKey(actor, "roles.duplicate"))) {
    return jsonUtf8({ error: "ليس لديك صلاحية لنسخ الدور." }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { name?: string; description?: string };
    if (!body.name?.trim()) {
      return jsonUtf8({ error: "اسم الدور الجديد مطلوب." }, { status: 400 });
    }
    const role = await duplicateRoleDefinition(
      id,
      {
        name: body.name,
        description: body.description ?? "",
      },
      actor,
    );
    return jsonUtf8({ data: role }, { status: 201 });
  } catch (error) {
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر نسخ الدور." },
      { status: 400 },
    );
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
