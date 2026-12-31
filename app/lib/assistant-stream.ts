import type { AssistantResult } from "./ai-contract.ts";

// One JSON object per line. The last line is always "result" or "error".
export type AssistantProgress =
  { type: "status"; text: string } | { type: "text"; text: string } | { type: "reset" };

type Final = { type: "result"; result: unknown } | { type: "error"; error: string };
export const STREAM_TYPE = "application/x-ndjson";

export const wantsStream = (request: Request) =>
  (request.headers.get("accept") ?? "").includes(STREAM_TYPE);

export function streamAssistant(
  request: Request,
  run: (request: Request, emit: (event: AssistantProgress) => void) => Promise<Response>,
): Response {
  const stopped = new AbortController(),
    encoder = new TextEncoder();

  // Next.js passes a proxied Request, which the Request constructor cannot copy directly.
  const init: RequestInit & { duplex: "half" } = {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half",
    signal: AbortSignal.any([request.signal, stopped.signal]),
  };

  const linked = new Request(request.url, init);
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: AssistantProgress | Final) => {
          if (!stopped.signal.aborted) {
            controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
          }
        };

        const failed =
          "The assistant could not complete this request. Try again. No entries were saved.";

        try {
          const response = await run(linked, send);
          const value = (await response.json()) as { error?: string };
          send(
            response.ok
              ? { type: "result", result: value }
              : { type: "error", error: value.error || failed },
          );
        } catch {
          send({ type: "error", error: failed });
        }
        if (!stopped.signal.aborted) {
          controller.close();
        }
      },

      cancel() {
        stopped.abort();
      },
    }),
    {
      headers: {
        "Content-Type": STREAM_TYPE + "; charset=utf-8",
        "Cache-Control": "private, no-store, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function readAssistant<T extends AssistantResult>(
  response: Response,
  onProgress: (event: AssistantProgress) => void,
): Promise<T> {
  const fallback = "The assistant could not complete this request. Try again.";
  if (!response.headers.get("content-type")?.startsWith(STREAM_TYPE) || !response.body) {
    const value = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) {
      throw Error(value.error || fallback);
    }
    return value;
  }

  const reader = response.body.getReader(),
    decoder = new TextDecoder();

  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line) {
        continue;
      }
      const event = JSON.parse(line) as AssistantProgress | Final;
      if (event.type === "error") {
        throw Error(event.error || fallback);
      }
      if (event.type === "result") {
        return event.result as T;
      }
      onProgress(event);
    }
    if (done) {
      throw Error(
        "The connection ended before the answer was finished. Try again. No entries were saved.",
      );
    }
  }
}
