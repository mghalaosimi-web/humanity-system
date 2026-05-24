import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decodeSessionCookie, SESSION_COOKIE_NAME } from "@/lib/session";
import { getDeviceIdFromRequest } from "@/lib/trusted-devices";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const typedUser = user as AuthSession;
  const currentDeviceId = getDeviceIdFromRequest(request);
  const currentClaims = await decodeSessionCookie(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const currentToken = currentClaims?.token ?? null;
  const now = new Date();
  const devices = await prisma.trustedDevice.findMany({
    where: { userId: typedUser.id },
    orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
  });
  const activeSessions = await prisma.session.findMany({
    where: {
      userId: typedUser.id,
      expiresAt: { gt: now },
    },
    select: {
      deviceId: true,
      token: true,
    },
  });
  const counts = new Map<string, number>();
  for (const session of activeSessions) {
    if (!session.deviceId) continue;
    counts.set(session.deviceId, (counts.get(session.deviceId) ?? 0) + 1);
  }
  const safeList = devices
    .map((device) => ({
      id: device.id,
      deviceName: device.deviceName,
      browser: device.browser,
      os: device.os,
      ipAddress: device.ipAddress,
      trusted: device.trusted,
      passkeyBound: device.passkeyBound,
      lastSeenAt: device.lastSeenAt.toISOString(),
      revokedAt: device.revokedAt?.toISOString() ?? null,
      createdAt: device.createdAt.toISOString(),
      updatedAt: device.updatedAt.toISOString(),
      activeSessionCount: counts.get(device.deviceId) ?? 0,
      isCurrent: currentDeviceId === device.deviceId,
      hasCurrentSession: currentDeviceId === device.deviceId && activeSessions.some(
        (session) => session.deviceId === device.deviceId && session.token === currentToken,
      ),
    }))
    .sort((left, right) => Number(right.isCurrent) - Number(left.isCurrent));
  return jsonUtf8({ data: safeList });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
