export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'no-store');
  return Response.json(data, { status, headers: responseHeaders });
}

export function unsupported(methods: string): Response {
  return json({ error: 'method_not_allowed' }, 405, { Allow: methods });
}

// Bound the bytes consumed even when a client streams a body without Content-Length.
export async function readJsonBody(request: Request): Promise<unknown> {
  const limit = 16 * 1024;
  const tooLarge = () => json({ error: 'payload_too_large' }, 413);
  if (Number(request.headers.get('Content-Length')) > limit) return tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length > limit - length) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      buffer.set(value, length);
      length += value.length;
    }
    return JSON.parse(new TextDecoder().decode(buffer.subarray(0, length)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
