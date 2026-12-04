import { expect, test as base } from '@playwright/test';
import type { HikeSummary } from '../support/api-types';
import { createWorkerHarness, type WorkerHarness } from '../support/worker';

const hour = 60 * 60 * 1000;

const test = base.extend<{ worker: WorkerHarness; clock: { advance(ms: number): void } }>({
  clock: async ({}, use) => {
    // The Worker runs in this Node process, so a fake Date.now controls its sense of time.
    const realNow = Date.now;
    let now = realNow();
    Date.now = () => now;
    await use({ advance: (ms) => { now += ms; } });
    Date.now = realNow;
  },
  worker: async ({ clock: _clock }, use) => {
    const worker = await createWorkerHarness();
    await use(worker);
    worker.close();
  }
});

test('demo bookings release their spots after an hour so nobody can sell out the demo for good', async ({ worker, clock }) => {
  const available = async () => {
    const hikes: HikeSummary[] = await (await worker.call('/api/hikes')).json();
    return hikes.find((hike) => hike.id === 'ember')?.available;
  };
  const session = await worker.call('/api/session');
  const cookie = session.headers.get('Set-Cookie')?.split(';')[0] ?? '';

  const booking = await worker.call('/api/reservations', {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: crypto.randomUUID(), tripId: 'ember', guest: 'Spot hoarder', quantity: 4 })
  });
  expect(booking.status).toBe(201);
  expect(await available()).toBe(0);

  clock.advance(hour - 60_000);
  expect(await available()).toBe(0);

  clock.advance(2 * 60_000);
  expect(await available()).toBe(4);
  expect(await (await worker.call('/api/reservations', { headers: { Cookie: cookie } })).json()).toEqual([]);
});
