import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getDeviceIdFromRequest } from "@/lib/trusted-devices";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
  const params = await context.params;
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const typedUser = user as AuthSession;
  const id = Number(params.id);
  if (!id || Number.isNaN(id)) {
    return jsonUtf8({ error: "معرّف الجهاز غير صالح." }, { status: 400 });
  }
  const device = await prisma.trustedDevice.findUnique({ where: { id } });
  if (!device || device.userId !== typedUser.id) {
    return jsonUtf8({ error: "الجهاز غير موجود أو لا تملك صلاحية إبطاله." }, { status: 404 });
  }
  if (getDeviceIdFromRequest(request) === device.deviceId) {
    return jsonUtf8({ error: "لا يمكن إبطال الجهاز الحالي من هذه الشاشة." }, { status: 400 });
  }
  const { updated, deletedSessions } = await prisma.$transaction(async (tx) => {
    const updatedDevice = await tx.trustedDevice.update({
      where: { id: device.id },
      data: {
        trusted: false,
        revokedAt: new Date(),
      },
    });

    const removedSessions = await tx.session.deleteMany({
      where: {
        userId: typedUser.id,
        deviceId: device.deviceId,
      },
    });

    return {
      updated: updatedDevice,
      deletedSessions: removedSessions,
    };
  });
  await createAuditLog({
    action: "security.device.revoke",
    module: "security",
    actor: typedUser,
    entityType: "trustedDevice",
    entityId: updated.id,
    entityName: updated.deviceName,
    details: `Revoked device ${updated.deviceName} and deleted ${deletedSessions.count} related sessions.`,
    ipAddress: request.headers.get("x-real-ip") ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });
  return jsonUtf8({ success: true, revokedSessions: deletedSessions.count });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
