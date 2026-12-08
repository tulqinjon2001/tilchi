import { apiError } from "./own-profile";

/** Send a model reply as plain text while it is being written. */
export async function streamReply(reply: AsyncGenerator<string>, label: string): Promise<Response> {
  // Wait for the first piece, so a model failure is an error status and not an empty reply.
  let first: IteratorResult<string>;
  try {
    first = await reply.next();
  } catch (e) {
    console.error(`${label} failed:`, e instanceof Error ? e.message : e);
    return apiError("ai_failed", 502);
  }
  if (first.done) return apiError("ai_failed", 502);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(encoder.encode(first.value)),
    async pull(c) {
      const next = await reply.next();
      if (next.done) c.close();
      else c.enqueue(encoder.encode(next.value));
    },
    async cancel() {
      await reply.return(undefined);
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
