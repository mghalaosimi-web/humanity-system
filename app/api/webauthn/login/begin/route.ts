import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { isSuspendedStatus, isLockedStatus, isPendingStatus } from "@/lib/user-status";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  try {
    const rawBody = await request.text();
    if (!rawBody.trim()) {
      return jsonUtf8({ error: "اسم المستخدم مطلوب." }, { status: 400 });
    }

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonUtf8({ error: "بيانات غير صالحة." }, { status: 400 });
    }

    const username = (body?.username || "").trim().toLowerCase();
    if (!username) {
      return jsonUtf8({ error: "اسم المستخدم مطلوب." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user) {
      return jsonUtf8({ error: "اسم المستخدم غير مسجل لدينا." }, { status: 401 });
    }

    // Apply exact same status restrictions as password login
    if (user.accountStatus === "مرفوض") {
      return jsonUtf8(
        { error: user.approvalNotes || "الحساب مرفوض. راجع مدير النظام." },
        { status: 403 },
      );
    }

    if (isSuspendedStatus(user.accountStatus)) {
      return jsonUtf8({ error: "هذا الحساب موقوف." }, { status: 403 });
    }

    if (isLockedStatus(user.accountStatus)) {
      return jsonUtf8({ error: "هذا الحساب مقفل مؤقتًا." }, { status: 403 });
    }

    if (isPendingStatus(user.accountStatus) && !user.firstLoginCompleted) {
      return jsonUtf8(
        { error: "هذا الحساب بانتظار التفعيل أو إكمال الدعوة." },
        { status: 403 },
      );
    }

    // Load active WebAuthn credentials for this user
    const credentials = await prisma.webAuthnCredential.findMany({
      where: { userId: user.id, revoked: false },
    });

    if (!credentials || credentials.length === 0) {
      return jsonUtf8(
        { error: "لا توجد بصمات مسجلة لهذا الحساب. يرجى الدخول بكلمة المرور أولاً لتفعيل البصمة." },
        { status: 400 },
      );
    }

    const hostHeader = request.headers.get("host") ?? undefined;
    const host = hostHeader ? hostHeader.split(":")[0] : undefined;
    const rpID = process.env.WEBAUTHN_RPID ?? host ?? "localhost";

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: credentials.map((c) => ({
        id: c.credentialId,
        type: "public-key",
        transports: c.transports ? (JSON.parse(c.transports) as any[]) : undefined,
      })),
      userVerification: "preferred",
    });

    // Store challenge
    await prisma.webAuthnChallenge.create({
      data: {
        challenge: options.challenge,
        purpose: "authentication",
        userId: user.id,
        payload: options as any,
        expiresAt: new Date(Date.now() + 2 * 60 * 1000), // 2 minutes expiration
      },
    });

    return jsonUtf8(options);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("[webauthn/login/begin] error:", error);
    }
    return jsonUtf8({ error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
