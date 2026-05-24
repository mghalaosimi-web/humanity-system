import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function getEmergencyCode() {
  return process.env.EMERGENCY_ACCESS_CODE || "owner-emergency-override";
}

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (actor.role !== "مالك النظام") {
    return NextResponse.json(
      { message: "وضع الطوارئ متاح لمالك النظام فقط." },
      { status: 403 },
    );
  }
  const body = (await request.json()) as Record<string, unknown>;
  const code = String(body.code ?? "").trim();
  if (!code || code !== getEmergencyCode()) {
    return NextResponse.json(
      { message: "كود الطوارئ غير صحيح." },
      { status: 403 },
    );
  }
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  const settings = await prisma.systemSettings.upsert({
    where: { id: 1 },
    update: {
      emergencyModeEnabled: true,
      emergencyModeExpiresAt: expiresAt,
      emergencyActivatedById: actor.id,
    },
    create: {
      id: 1,
      enabledModules: JSON.stringify({}),
      generalSettings: JSON.stringify({}),
      emergencyModeEnabled: true,
      emergencyModeExpiresAt: expiresAt,
      emergencyActivatedById: actor.id,
    },
  });
  await createAuditLog({
    action: "دخول طوارئ",
    module: "الإعدادات",
    actor,
    details: "تم تفعيل وضع الطوارئ بصلاحيات مؤقتة لمدة ساعة.",
    isEmergency: true,
  });
  return NextResponse.json({
    emergencyModeEnabled: settings.emergencyModeEnabled,
    emergencyModeExpiresAt: settings.emergencyModeExpiresAt?.toISOString() ?? null,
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

export async function DELETE(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  if (actor.role !== "مالك النظام" && actor.role !== "مدير النظام") {
    return NextResponse.json(
      { message: "إيقاف وضع الطوارئ متاح للمالك أو مدير النظام فقط." },
      { status: 403 },
    );
  }
  const settings = await prisma.systemSettings.upsert({
    where: { id: 1 },
    update: {
      emergencyModeEnabled: false,
      emergencyModeExpiresAt: null,
      emergencyActivatedById: null,
    },
    create: {
      id: 1,
      enabledModules: JSON.stringify({}),
      generalSettings: JSON.stringify({}),
      emergencyModeEnabled: false,
    },
  });
  await createAuditLog({
    action: "تعديل",
    module: "الإعدادات",
    actor,
    details: "تم إيقاف وضع الطوارئ.",
    isEmergency: true,
  });
  return NextResponse.json({
    emergencyModeEnabled: settings.emergencyModeEnabled,
    emergencyModeExpiresAt: null,
  });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
