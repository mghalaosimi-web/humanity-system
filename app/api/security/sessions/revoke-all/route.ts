import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const typedUser = user as AuthSession;
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const currentClaims = await decodeSessionCookie(cookieValue);
  const currentToken = currentClaims?.token ?? null;
  if (!currentToken) {
    return jsonUtf8({ error: "تعذر تحديد الجلسة الحالية." }, { status: 400 });
  }
  const result = await prisma.session.deleteMany({
    where: {
      userId: typedUser.id,
      NOT: { token: currentToken },
    },
  });
  return jsonUtf8({ success: true, deleted: result.count });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
