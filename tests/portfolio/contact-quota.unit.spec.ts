import { expect } from '@playwright/test';
import { origin, workerTest as test, type WorkerHarness } from '../support/worker';

/** Sends one contact request from `ip` and returns the status. `delivered` controls the fake email provider. */
async function contactFrom(worker: WorkerHarness, ip: string, delivered = true) {
  const response = await worker.call('/api/portfolio/contact', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ id: crypto.randomUUID(), name: 'Example', email: 'qa@example.test', message: '', skills: [] }),
    env: { sendPortfolioTestEmail: () => ({ ok: delivered }) }
  });
  return response.status;
}

test('a rejected delivery gives the sender their slot back', async ({ worker }) => {
  expect(await contactFrom(worker, '192.0.2.1', false)).toBe(502);
  for (let attempt = 0; attempt < 3; attempt++) expect(await contactFrom(worker, '192.0.2.1')).toBe(202);
});

test('one sender gets three messages an hour', async ({ worker }) => {
  for (let attempt = 0; attempt < 3; attempt++) expect(await contactFrom(worker, '192.0.2.1')).toBe(202);
  expect(await contactFrom(worker, '192.0.2.1')).toBe(429);
  expect(await contactFrom(worker, '192.0.2.2')).toBe(202);
});

test('the site-wide cap of 30 an hour holds under concurrent requests', async ({ worker }) => {
  for (let client = 1; client <= 9; client++) {
    for (let attempt = 0; attempt < 3; attempt++) expect(await contactFrom(worker, `192.0.2.${client}`)).toBe(202);
  }
  const lastSlots = await Promise.all(['192.0.2.10', '192.0.2.11', '192.0.2.12', '192.0.2.13']
    .map((ip) => contactFrom(worker, ip)));
  expect(lastSlots.sort()).toEqual([202, 202, 202, 429]);
});
