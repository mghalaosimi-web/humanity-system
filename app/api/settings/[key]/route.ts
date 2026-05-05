import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { setSetting } from "@/lib/settings";

export const runtime = "nodejs";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isManager = user.role === "مدير النظام";
  const isAdmin = user.role === "نائب المدير";

  if (!isManager && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Example of limited edit for Admin:
  // Admins cannot change 'maintenance_mode', 'enable_audit_log'
  if (isAdmin && !isManager) {
    const restrictedKeys = ["maintenance_mode", "enable_audit_log", "debug_mode", "system_name"];
    if (restrictedKeys.includes(resolvedParams.key)) {
      return NextResponse.json({ error: "صلاحياتك لا تسمح بتعديل هذا الإعداد" }, { status: 403 });
    }
  }

  try {
    const body = await request.json();
    const { value, type, group } = body;
    
    await setSetting(resolvedParams.key, value, type, group, user.id);
    return NextResponse.json({ message: "Setting updated successfully" });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update setting" }, { status: 500 });
  }
}
