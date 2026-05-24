import { NextRequest, NextResponse } from "next/server";
import {
  getChatErrorMessage,
  getChatErrorStatus,
  getMessages,
  sendMessage,
} from "@/lib/chat-server";
import { requireAuth } from "@/lib/guards";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const conversationId = Number(searchParams.get("conversationId") || "0");
  const limit = Number(searchParams.get("limit") || "30");
  const cursorValue = searchParams.get("cursor");
  const cursor = cursorValue ? Number(cursorValue) : undefined;
  if (!conversationId) {
    return NextResponse.json({ error: "conversationId مطلوب" }, { status: 400 });
  }
  try {
    const result = await getMessages(conversationId, user.id, limit, cursor);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: getChatErrorMessage(error, "فشل جلب الرسائل") },
      { status: getChatErrorStatus(error) },
    );
  }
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
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const { conversationId, message, type, attachmentId } = body as {
      conversationId?: number;
      message?: string;
      type?: string;
      attachmentId?: number;
    };

    if (!conversationId) {
      return NextResponse.json({ error: "conversationId مطلوب" }, { status: 400 });
    }

    const sentMessage = await sendMessage(
      conversationId,
      user.id,
      typeof message === "string" ? message : "",
      type,
      attachmentId,
    );

    return NextResponse.json({ data: sentMessage }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getChatErrorMessage(error, "فشل إرسال الرسالة") },
      { status: getChatErrorStatus(error) },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}
