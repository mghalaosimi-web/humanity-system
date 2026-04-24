import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { clearSessionCookie } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const actor = await getAuthenticatedUser(request, { allowPending: true });

  if (!(actor instanceof NextResponse)) {
    await createAuditLog({
      action: "خروج",
      module: "الجلسة",
      actor: {
        id: actor.id,
        name: actor.name,
        role: actor.role,
      },
      details: "تسجيل خروج من النظام.",
    });
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
