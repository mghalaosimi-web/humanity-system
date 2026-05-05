import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { getMessages, sendMessage } from "@/lib/chat-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const conversationId = parseInt(searchParams.get("conversationId") || "0");
  const limit = parseInt(searchParams.get("limit") || "50");
  const cursor = searchParams.get("cursor") ? parseInt(searchParams.get("cursor") as string) : undefined;

  if (!conversationId) return NextResponse.json({ error: "conversationId مطلوب" }, { status: 400 });

  try {
    const messages = await getMessages(conversationId, user.id, limit, cursor);
    return NextResponse.json({ data: messages });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل جلب الرسائل" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const { conversationId, message, type, attachmentId, fileUrl } = body;

    if (!conversationId || !message) {
      return NextResponse.json({ error: "بيانات ناقصة" }, { status: 400 });
    }

    const msg = await sendMessage(conversationId, user.id, message, type, attachmentId, fileUrl);
    return NextResponse.json({ data: msg });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "فشل إرسال الرسالة" }, { status: 500 });
  }
}
