import { NextRequest } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;

  const typedUser = user as AuthSession;

  // Identify current session token from cookie (never returned to client)
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const currentClaims = await decodeSessionCookie(cookieValue);
  const currentToken = currentClaims?.token ?? null;

  const sessions = await prisma.session.findMany({
    where: {
      userId: typedUser.id,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      updatedAt: true,
      expiresAt: true,
      token: true, // needed only for isCurrent check — never returned
    },
  });

  const safeList = sessions.map((s) => ({
    id: s.id,
    isCurrent: s.token === currentToken,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    // Session model has no device/ip fields — display as unavailable
    device: null,
    ipAddress: null,
  }));

  return jsonUtf8({ data: safeList });
}
