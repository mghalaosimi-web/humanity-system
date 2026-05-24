import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { clearInvite, markInviteUsed, resolveInviteToken } from "@/lib/user-invites";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const body = (await request.json()) as {
    token?: string;
    password?: string;
    confirmPassword?: string;
  };
  const token = String(body.token || "").trim();
  const password = String(body.password || "");
  const confirmPassword = String(body.confirmPassword || "");
  if (!token) {
    return jsonUtf8({ error: "رمز الدعوة غير صالح." }, { status: 400 });
  }
  if (password.length < 8) {
    return jsonUtf8({ error: "كلمة المرور يجب ألا تقل عن 8 أحرف." }, { status: 400 });
  }
  if (password !== confirmPassword) {
    return jsonUtf8({ error: "كلمتا المرور غير متطابقتين." }, { status: 400 });
  }
  const invite = await resolveInviteToken(token);
  if (!invite) {
    return jsonUtf8({ error: "رابط الدعوة غير صالح أو منتهي." }, { status: 404 });
  }
  const user = await prisma.user.findUnique({
    where: { id: invite.userId },
    select: { id: true, name: true, role: true },
  });
  if (!user) {
    return jsonUtf8({ error: "المستخدم المرتبط بالدعوة غير موجود." }, { status: 404 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashPassword(password),
      accountStatus: "نشط",
      mustChangePassword: false,
      firstLoginCompleted: true,
      phoneVerified: true,
      verificationCode: null,
    },
  });
  await markInviteUsed(user.id);
  await clearInvite(user.id);
  await createAuditLog({
    action: "USER_INVITE_ACCEPTED",
    module: "users",
    entityType: "user",
    entityId: user.id,
    entityName: user.name,
    details: `تم قبول الدعوة وتفعيل حساب المستخدم ${user.name}.`,
  });
  return jsonUtf8({ data: { ok: true } });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
