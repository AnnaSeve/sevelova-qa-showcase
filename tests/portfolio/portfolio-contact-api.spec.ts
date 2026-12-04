import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('direct contact accepts catalogue IDs and rejects unknown skills or cross-origin submissions', async ({ request, baseURL }) => {
  const data = { id: randomUUID(), name: 'Alex Example', email: 'alex@example.com', message: 'QA role', skills: ['playwright', 'seo'] };
  const origin = new URL(baseURL ?? '').origin;
  const crossOrigin = await request.post('/api/portfolio/contact', { headers: { Origin: 'https://example.com' }, data });
  expect(crossOrigin.status()).toBe(403);
  const invalid = await request.post('/api/portfolio/contact', {
    headers: { Origin: origin },
    data: { ...data, skills: ['invented-item'] }
  });
  expect(invalid.status()).toBe(422);
  for (const quantities of [{ playwright: 0 }, { playwright: 6 }, { playwright: 1.5 }, { invented: 2 }]) {
    const invalidQuantity = await request.post('/api/portfolio/contact', {
      headers: { Origin: origin }, data: { ...data, quantities }
    });
    expect(invalidQuantity.status()).toBe(422);
  }
  const accepted = await request.post('/api/portfolio/contact', { headers: { Origin: origin }, data });
  expect(accepted.status()).toBe(202);
  expect(await accepted.json()).toEqual({ accepted: true });
});
