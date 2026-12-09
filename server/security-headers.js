const documentPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'"
];

export const transportSecurity = 'max-age=2592000';

export function securityHeaders(type, path, inlineScriptHash) {
  const headers = {
    'Content-Type': type,
    // HTML and Markdown revalidate on every visit but stays eligible for the back/forward cache; other files revalidate too.
    'Cache-Control': type.startsWith('text/html') || type.startsWith('text/markdown') ? 'no-cache' : 'public, max-age=0, must-revalidate',
    'Strict-Transport-Security': transportSecurity,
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
    // The full allowlist is enforced. A Playwright spec visits every page and fails on any violation.
    const policy = [...documentPolicy];
    if (inlineScriptHash) policy[1] += ` ${inlineScriptHash}`;
    if (path === '/python-speedrun/index.html') {
      policy[1] += ' https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/';
      policy.push("worker-src 'self'");
    }
    headers['Content-Security-Policy'] = policy.join('; ');
  }
  return headers;
}
