import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getAllSettings, setSetting } from "@/lib/settings";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // Only managers or owners can view settings
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  
  // Basic security: allow admin/manager/owner
  if (!["مدير النظام", "مالك النظام", "نائب المدير"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const settings = await getAllSettings();
    return NextResponse.json({ data: settings });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireManagerAccess(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json(); // Array of { key, value, type, group }
    if (!Array.isArray(body)) return NextResponse.json({ error: "Body must be an array" }, { status: 400 });

    for (const item of body) {
      await setSetting(item.key, item.value, item.type, item.group, user.id);
    }

    return NextResponse.json({ message: "Settings updated successfully" });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
