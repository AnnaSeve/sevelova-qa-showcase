export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'no-store');
  return Response.json(data, { status, headers: responseHeaders });
}

export function unsupported(methods: string): Response {
  return json({ error: 'method_not_allowed' }, 405, { Allow: methods });
}
