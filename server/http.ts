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

/**
 * True when the Accept header names text/markdown and ranks it at least as high as HTML.
 * HTML's rank falls back to the text/* and any-type wildcards, so a client that ranks Markdown
 * below "anything" still gets HTML.
 * Browsers never name text/markdown, so they always get HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
  const ranks = new Map<string, number>();
  for (const range of (accept ?? '').split(',')) {
    const [type, ...parameters] = range.split(';').map((part) => part.trim().toLowerCase());
    const q = parameters.find((parameter) => parameter.startsWith('q='));
    const rank = q ? Number(q.slice(2)) : 1;
    if (type) ranks.set(type, Number.isFinite(rank) ? rank : 0);
  }
  const markdown = ranks.get('text/markdown') ?? 0;
  const html = ranks.get('text/html') ?? ranks.get('text/*') ?? ranks.get('*/*') ?? 0;
  return markdown > 0 && markdown >= html;
}
