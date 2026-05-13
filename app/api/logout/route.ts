import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import {
  clearSessionCookie,
  decodeSessionCookie,
  deleteDatabaseSessionByToken,
  SESSION_COOKIE_NAME,
} from "@/lib/session";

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

  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieValue) {
    try {
      const claims = await decodeSessionCookie(cookieValue);
      await deleteDatabaseSessionByToken(claims?.token);
    } catch {
      // Ignore if session already deleted or doesn't exist
    }
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
