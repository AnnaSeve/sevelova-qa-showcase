const documentPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'"
];

export function securityHeaders(type, path, inlineScriptHash) {
  const headers = {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  };
  if (path === '/python-speedrun/runner.js') {
    // This policy must be on the worker response. A document's CSP does not govern a network-loaded worker.
    headers['Content-Security-Policy'] = [
      "default-src 'none'",
      "script-src 'self' https://cdn.jsdelivr.net/pyodide/v0.26.4/full/ 'wasm-unsafe-eval'",
      'connect-src https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
      "worker-src 'none'"
    ].join('; ');
  } else if (type.startsWith('text/html')) {
    headers['X-Frame-Options'] = 'DENY';
    headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()';
    // Enforce embedding and base-URL restrictions while checking the resource allowlist in report-only mode.
    headers['Content-Security-Policy'] = "frame-ancestors 'none'; object-src 'none'; base-uri 'none'";
    const policy = [...documentPolicy];
    if (inlineScriptHash) policy[1] += ` ${inlineScriptHash}`;
    if (path === '/python-speedrun/index.html') {
      policy[1] += ' https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
      policy.push("worker-src 'self'");
    }
    headers['Content-Security-Policy-Report-Only'] = policy.join('; ');
  }
  return headers;
}
