import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
