import { NextRequest } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;

  const typedUser = user as AuthSession;
  const creds = await prisma.webAuthnCredential.findMany({
    where: { userId: typedUser.id },
    orderBy: { createdAt: "desc" },
  });

  const safe = creds.map((c) => ({
    id: c.id,
    name: c.name,
    transports: c.transports ? (JSON.parse(c.transports) as string[]) : null,
    createdAt: c.createdAt,
    lastUsedAt: c.lastUsedAt,
    trusted: c.trusted,
    revoked: c.revoked,
  }));

  return jsonUtf8({ data: safe });
}
