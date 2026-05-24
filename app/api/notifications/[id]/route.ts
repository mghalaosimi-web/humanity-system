import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { markAsRead } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const id = Number(resolvedParams.id);
    await markAsRead(id, user.id);
    return NextResponse.json({ message: "Notification marked as read" });
  } catch {
    return NextResponse.json({ error: "Failed to mark as read" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PATCH:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const id = Number(resolvedParams.id);
    await prisma.notification.deleteMany({
      where: {
        id,
        OR: [
          { userId: user.id },
          { roleTarget: user.role },
          { roleTarget: "all" },
        ],
      },
    });

    return NextResponse.json({ message: "Notification deleted" });
  } catch {
    return NextResponse.json({ error: "Failed to delete notification" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
