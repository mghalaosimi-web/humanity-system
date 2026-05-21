import { NextRequest } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params;
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;

  const typedUser = user as AuthSession;
  const id = Number(params.id);

  if (!id || isNaN(id)) {
    return jsonUtf8({ error: "معرّف الجلسة غير صالح." }, { status: 400 });
  }

  // Load the session and verify ownership
  const session = await prisma.session.findUnique({ where: { id } });

  if (!session || session.userId !== typedUser.id) {
    return jsonUtf8({ error: "الجلسة غير موجودة أو لا تملك صلاحية حذفها." }, { status: 404 });
  }

  // Prevent accidental deletion of current session
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const currentClaims = await decodeSessionCookie(cookieValue);
  if (currentClaims?.token && session.token === currentClaims.token) {
    return jsonUtf8(
      { error: "لا يمكن إنهاء الجلسة الحالية من هنا. استخدم تسجيل الخروج." },
      { status: 400 },
    );
  }

  await prisma.session.delete({ where: { id } });

  return jsonUtf8({ success: true });
}
