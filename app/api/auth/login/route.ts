import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { hashPassword, verifyPasswordWithFallback } from "@/lib/password";
import { buildPermissionOverrides } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { buildSessionForUser, applySessionCookie } from "@/lib/session";
import { isEmergencyModeActiveForOwner } from "@/lib/system-settings-server";
import { loginSchema } from "@/lib/validators/auth";
import type { AppSection } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  if (!rawBody.trim()) {
    return Response.json({ error: "empty request body" }, { status: 400 });
  }

  let body: unknown;

  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "invalid json body" }, { status: 400 });
  }

  try {
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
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
      return NextResponse.json(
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

      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة." },
        { status: 401 },
      );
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

      return NextResponse.json(
        { error: user.approvalNotes || "الحساب مرفوض. راجع مدير النظام." },
        { status: 403 },
      );
    }

    if (user.accountStatus === "موقوف") {
      await prisma.loginAttempt.create({
        data: {
          username,
          userId: user.id,
          success: false,
          reason: "الحساب موقوف",
          ipAddress,
        },
      });

      return NextResponse.json(
        { error: "الحساب موقوف حاليًا. تواصل مع الإدارة." },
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

    const { cookieValue, claims, session } = await buildSessionForUser({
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
      permissions: effectivePermissions,
    });

    const response = NextResponse.json(session);
    applySessionCookie(response, cookieValue, new Date(claims.exp));
    return response;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    if (process.env.NODE_ENV !== "production") {
      console.error("[auth/login] route error:", error);
    }

    return NextResponse.json(
      { error: errorMessage },
      { status: 500 },
    );
  }
}

function extractIpAddress(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }

  return request.headers.get("x-real-ip");
}
