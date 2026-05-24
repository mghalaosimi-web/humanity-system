import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = await request.json();
  const userId = Number(body.userId ?? 0);
  if (!Number.isFinite(userId) || userId <= 0) {
    return NextResponse.json({ message: "معرف الموظف غير صحيح." }, { status: 400 });
  }
  const canManageOthers =
    actor.role === "مالك النظام" || actor.role === "مدير النظام";
  if (!canManageOthers && actor.id !== userId) {
    return NextResponse.json(
      { message: "ليس لديك صلاحية لإرسال رمز لهذا الحساب." },
      { status: 403 },
    );
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await prisma.user.update({
    where: { id: userId },
    data: {
      verificationCode: code,
      accountStatus: "بانتظار التحقق",
    },
  });
  return NextResponse.json({
    ok: true,
    devCode: code,
  });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
