import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { getUserConversations, createConversation } from "@/lib/chat-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const convs = await getUserConversations(user.id);
    return NextResponse.json({ data: convs });
  } catch (error) {
    return NextResponse.json({ error: "فشل جلب المحادثات" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const { type, userIds, caseId, name } = body;

    // ensure user includes themselves
    const allUserIds = Array.from(new Set([user.id, ...(userIds || [])]));

    const conv = await createConversation(type, allUserIds, user.id, caseId, name);
    return NextResponse.json({ data: conv });
  } catch (error) {
    return NextResponse.json({ error: "فشل إنشاء المحادثة" }, { status: 500 });
  }
}
