import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('HTML pages enforce framing protections and stage their resource policy in report-only mode', async ({ request }) => {
  for (const path of ['/', '/skills', '/trailhead', '/python-speedrun/']) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const headers = response.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy-report-only']).toContain("default-src 'self'");
  }
  const missing = await request.get('/missing-portfolio-page');
  expect(missing.status()).toBe(404);
  expect(missing.headers()['x-frame-options']).toBe('DENY');
});

test('the portfolio policy allows the exact inline shortlist badge initializer', async ({ request }) => {
  const response = await request.get('/skills');
  const inlineScript = /<script>([\s\S]*?)<\/script>/.exec(await response.text())?.[1];
  expect(inlineScript).toContain('cart-count');
  const hash = createHash('sha256').update(inlineScript ?? '').digest('base64');
  expect(response.headers()['content-security-policy-report-only']).toContain(`'sha256-${hash}'`);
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
