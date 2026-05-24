import { NextRequest, NextResponse } from "next/server";
import { createAuditLog, listAuditLogs } from "@/lib/audit-server";
import { getAuthenticatedUser, requireApiAccess } from "@/lib/guards";
import { getSetting } from "@/lib/settings";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "activity", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const entries = await listAuditLogs();
  return NextResponse.json(entries);
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
  const isEnabled = await getSetting("enable_audit_log", true);
  if (!isEnabled) {
    return NextResponse.json({ message: "Audit logging is disabled" }, { status: 200 });
  }
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = (await request.json()) as Record<string, unknown>;
  const entry = await createAuditLog({
    action: String(body.action ?? "تعديل") as
      | "إضافة"
      | "تعديل"
      | "حذف"
      | "اعتماد"
      | "دخول"
      | "خروج"
      | "دخول طوارئ"
      | "رفض وصول",
    module: String(body.module ?? "النظام"),
    entityType: body.entityType ? String(body.entityType) : undefined,
    entityId:
      body.entityId === undefined || body.entityId === null || body.entityId === ""
        ? undefined
        : String(body.entityId),
    entityName: body.entityName ? String(body.entityName) : undefined,
    actor: {
      id: actor.id,
      name: actor.name,
      role: actor.role,
    },
    details: String(body.details ?? "عملية نظام"),
    isEmergency: Boolean(body.isEmergency),
  });
  return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
