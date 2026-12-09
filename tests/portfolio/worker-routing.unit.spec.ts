import { expect } from '@playwright/test';
import { workerTest as test } from '../support/worker';

test('www.sevelova.dev redirects permanently to the apex domain and keeps the path and query', async ({ worker }) => {
  const response = await worker.callUrl('http://www.sevelova.dev/skills?from=card');
  expect(response.status).toBe(308);
  expect(response.headers.get('Location')).toBe('https://sevelova.dev/skills?from=card');
});

test('files from Workers assets get security headers, and fonts get long-term caching', async ({ worker }) => {
  const served: string[] = [];
  const ASSETS = {
    fetch: async (request: Request) => {
      served.push(new URL(request.url).pathname);
      return new Response('body', { headers: { 'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=0' } });
    }
  };
  const font = await worker.call('/fonts/example.woff2', { env: { ASSETS } });
  expect(served).toEqual(['/fonts/example.woff2']);
  expect(font.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
  expect(font.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(font.headers.get('Strict-Transport-Security')).toBe('max-age=2592000');
});

test('a file Workers assets doesn’t have falls back to the branded 404 page', async ({ worker }) => {
  const ASSETS = { fetch: async () => new Response('missing', { status: 404 }) };
  const response = await worker.call('/no-such-file.png', { env: { ASSETS } });
  expect(response.status).toBe(404);
  expect(response.headers.get('Content-Type')).toContain('text/html');
  expect(await response.text()).toContain('Off the happy path');
});

test('a HEAD request for Markdown gets the Markdown headers and no body', async ({ worker }) => {
  const response = await worker.call('/about-me', { method: 'HEAD', headers: { Accept: 'text/markdown' } });
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
  expect(response.headers.get('Vary')).toBe('Accept');
  expect(response.headers.get('Cache-Control')).toBe('no-cache');
  expect(await response.text()).toBe('');
});

test('discovery documents are served by the Worker, never by Workers assets, so they keep their headers', async ({ worker }) => {
  const served: string[] = [];
  const ASSETS = { fetch: async (request: Request) => { served.push(new URL(request.url).pathname); return new Response('stale', { status: 200 }); } };
  for (const path of ['/.well-known/api-catalog', '/.well-known/ai-catalog.json', '/.well-known/agent-skills/index.json',
    '/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md']) {
    const response = await worker.call(path, { env: { ASSETS } });
    expect(response.status, path).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin'), path).toBe('*');
  }
  expect(served).toEqual([]);
});

test('an unknown /.well-known/ path is a plain 404 without CORS, and there is no MCP server card', async ({ worker }) => {
  const ASSETS = { fetch: async () => new Response('missing', { status: 404 }) };
  for (const path of ['/.well-known/mcp/server-card.json', '/.well-known/agent-skills/unknown/SKILL.md']) {
    const response = await worker.call(path, { env: { ASSETS } });
    expect(response.status, path).toBe(404);
    expect(response.headers.get('Access-Control-Allow-Origin'), path).toBeNull();
  }
});
