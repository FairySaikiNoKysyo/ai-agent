import { cookies } from "next/headers";
import { runAgent } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  let message: unknown;
  try {
    ({ message } = await req.json());
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof message !== "string" || !message.trim()) {
    return Response.json({ error: "Missing message" }, { status: 400 });
  }

  // Session: scope the agent's workspace per browser, no login required.
  const cookieStore = await cookies();
  let sessionId = cookieStore.get("agent_session")?.value;
  let setCookie = false;
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    setCookie = true;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const ev of runAgent(message as string, sessionId!)) {
          controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));
        }
      } catch (e) {
        controller.enqueue(
          encoder.encode(
            JSON.stringify({ type: "error", message: (e as Error).message }) +
              "\n",
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (setCookie) {
    headers["Set-Cookie"] =
      `agent_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`;
  }
  return new Response(stream, { headers });
}
