import { NextRequest } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { resolveInviteToken } from "@/lib/user-invites";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get("token")?.trim();
  if (!token) {
    return jsonUtf8({ error: "رمز الدعوة غير صالح." }, { status: 400 });
  }

  const invite = await resolveInviteToken(token);
  if (!invite) {
    return jsonUtf8({ error: "رابط الدعوة غير صالح أو منتهي." }, { status: 404 });
  }

  const user = await prisma.user.findUnique({
    where: { id: invite.userId },
    select: { id: true, name: true, username: true, role: true },
  });
  if (!user) {
    return jsonUtf8({ error: "المستخدم المرتبط بالدعوة غير موجود." }, { status: 404 });
  }

  return jsonUtf8({
    data: {
      userId: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      type: invite.type,
      expiresAt: invite.expiresAt,
    },
  });
}
