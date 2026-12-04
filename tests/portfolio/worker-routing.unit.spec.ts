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
  expect(font.headers.get('Strict-Transport-Security')).toBe('max-age=31536000; includeSubDomains');
});

test('a file Workers assets doesn’t have falls back to the branded 404 page', async ({ worker }) => {
  const ASSETS = { fetch: async () => new Response('missing', { status: 404 }) };
  const response = await worker.call('/no-such-file.png', { env: { ASSETS } });
  expect(response.status).toBe(404);
  expect(response.headers.get('Content-Type')).toContain('text/html');
  expect(await response.text()).toContain('Off the happy path');
});
