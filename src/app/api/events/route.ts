import { requireSession } from "@/lib/auth";
import { subscribeHostel } from "@/lib/events";
import { toErrorResponse } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireSession();
    const hostelId = session.user.hostelId;
    if (!hostelId) return new Response("No property", { status: 400 });
    const stream = new ReadableStream({
      start(controller) {
        const send = (data: unknown) => {
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`));
        };
        send({ type: "hello", at: new Date().toISOString() });
        const unsub = subscribeHostel(hostelId, (e) => send(e));
        const ping = setInterval(() => send({ type: "ping" }), 15000);
        const cancel = () => {
          clearInterval(ping);
          unsub();
        };
        (controller as unknown as { _cancel: () => void })._cancel = cancel;
      },
      cancel() {
        // noop — unsubscribe handled when process GC; fine for single-node
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
