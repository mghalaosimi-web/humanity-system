import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { getUserNotifications, createNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const notifications = await getUserNotifications(user.id, user.role);
    return NextResponse.json({ data: notifications });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const notification = await createNotification({
      ...body,
      createdById: user.id
    });
    return NextResponse.json({ data: notification }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to create notification" }, { status: 500 });
  }
}
