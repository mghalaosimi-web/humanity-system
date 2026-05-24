import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getDeviceIdFromRequest } from "@/lib/trusted-devices";
import type { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

export async function DELETE(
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
    return jsonUtf8({ error: "الجهاز غير موجود أو لا تملك صلاحية حذفه." }, { status: 404 });
  }
  if (getDeviceIdFromRequest(request) === device.deviceId) {
    return jsonUtf8({ error: "لا يمكن حذف الجهاز الحالي من هذه الشاشة." }, { status: 400 });
  }
  await prisma.$transaction([
    prisma.session.deleteMany({
      where: {
        userId: typedUser.id,
        deviceId: device.deviceId,
      },
    }),
    prisma.trustedDevice.delete({
      where: { id: device.id },
    }),
  ]);
  await createAuditLog({
    action: "security.device.delete",
    module: "security",
    actor: typedUser,
    entityType: "trustedDevice",
    entityId: device.id,
    entityName: device.deviceName,
    details: `Deleted trusted device ${device.deviceName} and revoked related sessions.`,
    ipAddress: device.ipAddress ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });
  return jsonUtf8({ success: true });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
