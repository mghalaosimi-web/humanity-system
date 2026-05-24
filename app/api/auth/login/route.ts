import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { hashPassword, verifyPasswordWithFallback } from "@/lib/password";
import { buildPermissionOverrides } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { buildSessionForUser, applySessionCookie } from "@/lib/session";
import { isEmergencyModeActiveForOwner } from "@/lib/system-settings-server";
import { applyDeviceCookie, syncTrustedDeviceSafely } from "@/lib/trusted-devices";
import { isLockedStatus, isPendingStatus, isSuspendedStatus } from "@/lib/user-status";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";
import { loginSchema } from "@/lib/validators/auth";
import type { AppSection } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const rawBody = await request.text();
  if (!rawBody.trim()) {
    return jsonUtf8({ error: "empty request body" }, { status: 400 });
  }
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonUtf8({ error: "invalid json body" }, { status: 400 });
  }
  try {
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return jsonUtf8(
        { error: parsed.error.issues[0]?.message ?? "بيانات الدخول غير صالحة." },
        { status: 400 },
      );
    }

    const username = parsed.data.username.trim().toLowerCase();
    const password = parsed.data.password;
    const ipAddress = extractIpAddress(request);
    const blockWindowStart = new Date(Date.now() - 15 * 60 * 1000);

    const failedAttempts = await prisma.loginAttempt.count({
      where: {
        username,
        success: false,
        createdAt: {
          gte: blockWindowStart,
        },
      },
    });

    if (failedAttempts >= 5) {
      return jsonUtf8(
        { error: "تم تعليق محاولات الدخول مؤقتًا. حاول مرة أخرى بعد قليل." },
        { status: 429 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
      include: { permissions: true },
    });

    const verification = await verifyPasswordWithFallback(
      username,
      password,
      user?.password ?? "",
    );

    if (!user || !verification.valid) {
      await prisma.loginAttempt.create({
        data: {
          username,
          success: false,
          reason: "بيانات الدخول غير صحيحة",
          ipAddress,
        },
      });

      return jsonUtf8({ error: "بيانات الدخول غير صحيحة." }, { status: 401 });
    }

    if (user.accountStatus === "مرفوض") {
      await prisma.loginAttempt.create({
        data: {
          username,
          userId: user.id,
          success: false,
          reason: user.approvalNotes || "الحساب مرفوض",
          ipAddress,
        },
      });

      return jsonUtf8(
        { error: user.approvalNotes || "الحساب مرفوض. راجع مدير النظام." },
        { status: 403 },
      );
    }

    if (isSuspendedStatus(user.accountStatus)) {
      await prisma.loginAttempt.create({
        data: {
          username,
          userId: user.id,
          success: false,
          reason: "الحساب موقوف",
          ipAddress,
        },
      });

      return jsonUtf8({ error: "هذا الحساب موقوف" }, { status: 403 });
    }

    if (isLockedStatus(user.accountStatus)) {
      await prisma.loginAttempt.create({
        data: {
          username,
          userId: user.id,
          success: false,
          reason: "الحساب مقفل مؤقتًا",
          ipAddress,
        },
      });

      return jsonUtf8({ error: "هذا الحساب مقفل مؤقتًا" }, { status: 403 });
    }

    if (isPendingStatus(user.accountStatus) && !user.firstLoginCompleted) {
      return jsonUtf8(
        { error: "هذا الحساب بانتظار التفعيل أو إكمال الدعوة." },
        { status: 403 },
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
        ...(verification.needsRehash ? { password: await hashPassword(password) } : {}),
      },
      include: { permissions: true },
    });

    await prisma.loginAttempt.create({
      data: {
        username,
        userId: updatedUser.id,
        success: true,
        reason: "تسجيل دخول ناجح",
        ipAddress,
      },
    });

    await createAuditLog({
      action: "دخول",
      module: "الجلسة",
      actor: {
        id: updatedUser.id,
        name: updatedUser.name,
        role: updatedUser.role,
      },
      details: "تسجيل دخول ناجح إلى النظام.",
    });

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
      console.error("[auth/login] route error:", error);
    }

    // Prisma P1001: Can't reach database server
    const isPrismaConnectionError =
      (error instanceof Error &&
        (error.message.includes("P1001") ||
          error.message.includes("Can't reach database server") ||
          error.message.includes("connect ECONNREFUSED"))) ||
      (typeof error === "object" && error !== null && (error as { code?: string }).code === "P1001");

    if (isPrismaConnectionError) {
      return jsonUtf8(
        {
          error:
            "تعذر الاتصال بقاعدة البيانات. تأكد من تشغيل PostgreSQL أو صحة رابط DATABASE_URL.",
        },
        { status: 503 },
      );
    }

    // Generic server error – do NOT expose raw message to the client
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
