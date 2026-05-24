import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { actorHasAnyPermissionKey, listPermissionTemplates } from "@/lib/user-access";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canView = await actorHasAnyPermissionKey(actor, [
    "users.managePermissions",
    "roles.view",
    "users.view",
  ]);
  if (!canView) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض قوالب الصلاحيات." }, { status: 403 });
  }
  return jsonUtf8({ data: listPermissionTemplates() });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
