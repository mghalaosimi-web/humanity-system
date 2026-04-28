import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { clearSessionCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { prisma } from "@/lib/prisma";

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
      await prisma.session.delete({
        where: { token: cookieValue },
      });
    } catch {
      // Ignore if session already deleted or doesn't exist
    }
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
