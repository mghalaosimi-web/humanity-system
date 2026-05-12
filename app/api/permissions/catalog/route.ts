import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { actorHasAnyPermissionKey, listPermissionCatalog } from "@/lib/user-access";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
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
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض كتالوج الصلاحيات." }, { status: 403 });
  }

  return jsonUtf8({ data: listPermissionCatalog() });
}
