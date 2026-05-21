import { NextRequest } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;

  const typedUser = user as AuthSession;

  // Identify current session token to preserve it
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const currentClaims = await decodeSessionCookie(cookieValue);
  const currentToken = currentClaims?.token ?? null;

  if (!currentToken) {
    return jsonUtf8({ error: "تعذر تحديد الجلسة الحالية." }, { status: 400 });
  }

  // Delete all sessions for this user EXCEPT the current one
  const result = await prisma.session.deleteMany({
    where: {
      userId: typedUser.id,
      NOT: { token: currentToken },
    },
  });

  return jsonUtf8({ success: true, deleted: result.count });
}
