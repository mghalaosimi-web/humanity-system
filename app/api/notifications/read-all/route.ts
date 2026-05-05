import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { markAllAsRead } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await markAllAsRead(user.id, user.role);
    return NextResponse.json({ message: "All notifications marked as read" });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to mark all as read" }, { status: 500 });
  }
}
