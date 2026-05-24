import { NextRequest, NextResponse } from "next/server";
import {
  createConversation,
  getAvailableChatUsers,
  getChatErrorMessage,
  getChatErrorStatus,
  getUserConversations,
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
  const caseIdParam = searchParams.get("caseId");
  const caseId = caseIdParam ? Number(caseIdParam) : undefined;
  try {
    const [conversations, contacts] = await Promise.all([
      getUserConversations(user.id, { caseId }),
      getAvailableChatUsers(user.id),
    ]);

    return NextResponse.json({ data: conversations, contacts });
  } catch (error) {
    return NextResponse.json(
      { error: getChatErrorMessage(error, "فشل جلب المحادثات") },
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
    const { type, userIds, caseId, name } = body as {
      type?: string;
      userIds?: number[];
      caseId?: number;
      name?: string;
    };

    if (!type) {
      return NextResponse.json({ error: "نوع المحادثة مطلوب." }, { status: 400 });
    }

    const conversation = await createConversation(
      type,
      Array.isArray(userIds) ? userIds : [],
      user.id,
      typeof caseId === "number" ? caseId : undefined,
      name,
    );

    return NextResponse.json({ data: conversation }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getChatErrorMessage(error, "فشل إنشاء المحادثة") },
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
