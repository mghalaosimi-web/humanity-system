import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { createNotification, getUserNotifications } from "@/lib/services/notifications";
import type { CreateNotificationParams } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const notifications = await getUserNotifications(user.id, user.role);
    return NextResponse.json({ data: notifications });
  } catch {
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<CreateNotificationParams>;
    if (!body.title || !body.message) {
      return NextResponse.json({ error: "Title and message are required" }, { status: 400 });
    }

    const notification = await createNotification({
      title: body.title,
      message: body.message,
      type: body.type,
      module: body.module,
      priority: body.priority,
      userId: body.userId,
      roleTarget: body.roleTarget,
      relatedType: body.relatedType,
      relatedId: body.relatedId,
      actionUrl: body.actionUrl,
      createdById: user.id,
    });

    return NextResponse.json({ data: notification }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create notification" }, { status: 500 });
  }
}
