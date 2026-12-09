import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { sitemapRoutes } from '../support/data';

const hsts = 'max-age=2592000';

test('every public page enforces the full content security policy and the baseline headers', async ({ request }) => {
  for (const path of [...sitemapRoutes, '/missing-portfolio-page']) {
    const response = await request.get(path);
    const headers = response.headers();
    expect(headers['content-security-policy'], path).toContain("default-src 'self'");
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy-report-only'], path).toBeUndefined();
    expect(headers['x-frame-options'], path).toBe('DENY');
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['strict-transport-security'], path).toBe(hsts);
    // Revalidate HTML on every visit, but don't block the back/forward cache with no-store.
    expect(headers['cache-control'], path).toBe('no-cache');
  }
});

test('static files and API responses carry the baseline headers too', async ({ request }) => {
  for (const path of ['/portfolio.css', '/portfolio.js', '/anna-sevelova-with-geralt-blue-tongued-skink.webp', '/cv/Anna_Sevelova_CV_EN.pdf']) {
    const headers = (await request.get(path)).headers();
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['strict-transport-security'], path).toBe(hsts);
  }
  // Personal data never sits in a shared cache.
  expect((await request.get('/api/hikes')).headers()['cache-control']).toBe('no-store');
});

test('the portfolio policy allows the exact inline shortlist badge initializer', async ({ request }) => {
  const response = await request.get('/skills');
  const inlineScript = /<script>([\s\S]*?)<\/script>/.exec(await response.text())?.[1];
  expect(inlineScript).toContain('cart-count');
  const hash = createHash('sha256').update(inlineScript ?? '').digest('base64');
  expect(response.headers()['content-security-policy']).toContain(`'sha256-${hash}'`);
});

test('the Python worker response limits network access to the pinned runtime and disallows nested workers', async ({ request }) => {
  const response = await request.get('/python-speedrun/runner.js');
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('text/javascript');
  const policy = response.headers()['content-security-policy'];
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain('connect-src https://cdn.jsdelivr.net/pyodide/v0.26.4/full/');
  expect(policy).toContain("worker-src 'none'");
});
