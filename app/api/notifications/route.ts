import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireAuth } from "@/lib/guards";
import { createNotification, getUserNotifications } from "@/lib/services/notifications";
import type { CreateNotificationParams } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return jsonUtf8({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const notifications = await getUserNotifications(user.id, user.role);
    return jsonUtf8({ data: notifications });
  } catch {
    return jsonUtf8({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return jsonUtf8({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Partial<CreateNotificationParams>;
    if (!body.title || !body.message) {
      return jsonUtf8({ error: "Title and message are required" }, { status: 400 });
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

    return jsonUtf8({ data: notification }, { status: 201 });
  } catch {
    return jsonUtf8({ error: "Failed to create notification" }, { status: 500 });
  }
}
