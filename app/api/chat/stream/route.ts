import { NextRequest, NextResponse } from "next/server";
import { subscribeToChatEvents } from "@/lib/chat-events";
import { requireAuth } from "@/lib/guards";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      send({ type: "ready" });

      const unsubscribe = subscribeToChatEvents((event) => {
        if (event.audienceUserIds.includes(user.id)) {
          send(event);
        }
      });

      const pingId = setInterval(() => {
        send({ type: "ping" });
      }, 25000);

      request.signal.addEventListener("abort", () => {
        clearInterval(pingId);
        unsubscribe();
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
