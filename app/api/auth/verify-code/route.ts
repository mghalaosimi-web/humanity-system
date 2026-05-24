import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { applySessionCookie, buildSessionForUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = await request.json();
  const userId = Number(body.userId ?? 0);
  const code = String(body.code ?? "").trim();
  if (!Number.isFinite(userId) || !code) {
    return NextResponse.json({ message: "رمز التحقق غير صحيح." }, { status: 400 });
  }
  const canManageOthers =
    actor.role === "مالك النظام" || actor.role === "مدير النظام";
  if (!canManageOthers && actor.id !== userId) {
    return NextResponse.json(
      { message: "ليس لديك صلاحية للتحقق لهذا الحساب." },
      { status: 403 },
    );
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });
  if (!user || user.verificationCode !== code) {
    return NextResponse.json({ message: "رمز التحقق غير صحيح." }, { status: 400 });
  }
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      phoneVerified: true,
      verificationCode: null,
      accountStatus:
        user.accountStatus === "نشط" ? "نشط" : "بانتظار موافقة مدير النظام",
    },
  });
  const { session, cookieValue, claims } = await buildSessionForUser({
    id: updatedUser.id,
    employeeNumber: updatedUser.employeeNumber,
    name: updatedUser.name,
    username: updatedUser.username,
    phone: updatedUser.phone,
    role: updatedUser.role,
    branch: updatedUser.branch,
    department: updatedUser.department,
    accountStatus: updatedUser.accountStatus,
    phoneVerified: updatedUser.phoneVerified,
    firstLoginCompleted: updatedUser.firstLoginCompleted,
    mustChangePassword: updatedUser.mustChangePassword,
    lastLoginAt: updatedUser.lastLoginAt?.toISOString() ?? null,
    profileImageUrl: updatedUser.profileImageUrl ?? null,
  });
  const response = NextResponse.json(session);
  applySessionCookie(response, cookieValue, new Date(claims.exp));
  return response;
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
