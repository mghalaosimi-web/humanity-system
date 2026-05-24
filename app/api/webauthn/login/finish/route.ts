import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { base64UrlDecode } from "@/lib/webauthn";
import { isSuspendedStatus, isLockedStatus, isPendingStatus } from "@/lib/user-status";
import { createAuditLog } from "@/lib/audit-server";
import { buildPermissionOverrides } from "@/lib/permissions";
import { isEmergencyModeActiveForOwner } from "@/lib/system-settings-server";
import { buildSessionForUser, applySessionCookie } from "@/lib/session";
import { applyDeviceCookie, syncTrustedDeviceSafely } from "@/lib/trusted-devices";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";
import type { AppSection } from "@/types/auth";

export const runtime = "nodejs";

const ALLOWED_ORIGINS = [
  "https://humanity-system.vercel.app",
];

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (origin.startsWith("http://localhost:")) return true;
  if (origin === "http://localhost") return true;
  return false;
}

export async function POST(request: NextRequest) {
  try {
  try {
    const rawBody = await request.text();
    if (!rawBody.trim()) {
      return jsonUtf8({ error: "البيانات غير صالحة." }, { status: 400 });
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

    const assertion = body?.assertion;
    if (!assertion || !assertion.id) {
      return jsonUtf8({ error: "بيانات التحقق بالبصمة غير صالحة." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { username },
      include: { permissions: true },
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

    const credentialId = assertion.id;
    const credential = await prisma.webAuthnCredential.findUnique({
      where: { credentialId },
    });

    if (!credential || credential.userId !== user.id || credential.revoked) {
      return jsonUtf8({ error: "التحقق من البصمة غير صالح أو تم إلغاؤه." }, { status: 401 });
    }

    // Load active challenge
    const challengeRow = await prisma.webAuthnChallenge.findFirst({
      where: {
        userId: user.id,
        purpose: "authentication",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!challengeRow) {
      return jsonUtf8({ error: "انتهت صلاحية تحدي التحقق. يرجى المحاولة مجدداً." }, { status: 400 });
    }

    const expectedChallenge = challengeRow.challenge;
    const originHeader = request.headers.get("origin");
    if (!originHeader || !isOriginAllowed(originHeader)) {
      return jsonUtf8({ error: "أصل الطلب غير مصرح به." }, { status: 400 });
    }
    const expectedOrigin = process.env.WEBAUTHN_ORIGIN || originHeader;
    const expectedRPID = process.env.WEBAUTHN_RPID || (request.headers.get("host") || "localhost").split(":")[0];

    const verification = await verifyAuthenticationResponse({
      response: assertion,
      expectedChallenge,
      expectedOrigin,
      expectedRPID,
      credential: {
        id: credential.credentialId,
        publicKey: base64UrlDecode(credential.publicKey),
        counter: credential.signCount,
        transports: credential.transports ? (JSON.parse(credential.transports) as any[]) : undefined,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      await prisma.webAuthnChallenge.deleteMany({ where: { id: challengeRow.id } });
      return jsonUtf8({ error: "فشل التحقق من البصمة." }, { status: 400 });
    }

    // Update credential usage counter
    const signCount = typeof verification.authenticationInfo.newCounter === "number"
      ? verification.authenticationInfo.newCounter
      : credential.signCount + 1;

    await prisma.webAuthnCredential.update({
      where: { id: credential.id },
      data: {
        signCount,
        lastUsedAt: new Date(),
      },
    });

    // Clean up consumed challenge
    await prisma.webAuthnChallenge.deleteMany({ where: { id: challengeRow.id } });

    // Update user login timestamp
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: { permissions: true },
    });

    const ipAddress = extractIpAddress(request);

    // Save login attempt history
    await prisma.loginAttempt.create({
      data: {
        username,
        userId: updatedUser.id,
        success: true,
        reason: "تسجيل دخول ناجح بالبصمة",
        ipAddress,
      },
    });

    // Audit logs
    await createAuditLog({
      action: "دخول",
      module: "الجلسة",
      actor: {
        id: updatedUser.id,
        name: updatedUser.name,
        role: updatedUser.role,
      },
      details: "تسجيل دخول ناجح باستخدام مفتاح المرور / البصمة.",
    });

    // Build permissions overrides/permissions
    const effectivePermissions =
      updatedUser.role === "مالك النظام" && (await isEmergencyModeActiveForOwner(updatedUser.id))
        ? buildPermissionOverrides("مدير النظام", updatedUser.id)
        : updatedUser.permissions.map((permission) => ({
            id: permission.id,
            userId: permission.userId,
            module: permission.module as AppSection,
            canRead: permission.canRead,
            canCreate: permission.canCreate,
            canUpdate: permission.canUpdate,
            canDelete: permission.canDelete,
            canApprove: permission.canApprove,
            canExport: permission.canExport,
            createdAt: permission.createdAt.toISOString(),
            updatedAt: permission.updatedAt.toISOString(),
          }));

    const trustedDeviceResult = await syncTrustedDeviceSafely({
      userId: updatedUser.id,
      request,
      passkeyBound: true,
    });

    const { cookieValue, expiresAt, session } = await buildSessionForUser({
      id: updatedUser.id,
      employeeNumber: updatedUser.employeeNumber,
      name: updatedUser.name,
      username: updatedUser.username,
      phone: updatedUser.phone,
      role: updatedUser.role,
      jobTitle: updatedUser.jobTitle,
      branch: updatedUser.branch,
      department: updatedUser.department,
      accountStatus: updatedUser.accountStatus,
      phoneVerified: updatedUser.phoneVerified,
      firstLoginCompleted: updatedUser.firstLoginCompleted,
      mustChangePassword: updatedUser.mustChangePassword,
      lastLoginAt: updatedUser.lastLoginAt?.toISOString() ?? null,
      profileImageUrl: updatedUser.profileImageUrl ?? null,
      permissions: effectivePermissions,
    }, trustedDeviceResult?.trustedDevice?.deviceId
      ? {
          deviceId: trustedDeviceResult.trustedDevice.deviceId,
        }
      : undefined);

    const permissionKeys = await getEffectivePermissionKeysForUser({
      id: updatedUser.id,
      role: updatedUser.role,
    });

    const response = jsonUtf8({
      ...session,
      permissionKeys,
      mobilePermissions: permissionKeys,
      allowedModules: Array.from(
        new Set(
          permissionKeys
            .filter((key) => key.endsWith(".view"))
            .map((key) => key.split(".")[0]),
        ),
      ),
    });

    applySessionCookie(response, cookieValue, expiresAt);
    if (trustedDeviceResult?.trustedDevice?.deviceId) {
      applyDeviceCookie(response, trustedDeviceResult.trustedDevice.deviceId);
    }
    return response;
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("[webauthn/login/finish] error:", error);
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

function extractIpAddress(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }
  return request.headers.get("x-real-ip");
}
