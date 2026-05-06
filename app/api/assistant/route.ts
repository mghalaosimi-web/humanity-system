import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { processAssistantQuery } from "@/lib/ai";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { question } = await request.json();
    if (!question || typeof question !== "string") {
      return NextResponse.json({ error: "سؤال غير صالح" }, { status: 400 });
    }

    const responseData = await processAssistantQuery(question, user);
    
    return NextResponse.json({ data: responseData });
  } catch (error: any) {
    console.error("Assistant Route Error:", error);
    return NextResponse.json({ error: "فشل المساعد في الاستجابة" }, { status: 500 });
  }
}
