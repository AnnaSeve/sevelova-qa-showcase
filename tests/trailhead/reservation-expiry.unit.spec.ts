import { expect } from '@playwright/test';
import type { HikeSummary } from '../support/api-types';
import { workerTest as test } from '../support/worker';

const hour = 60 * 60 * 1000;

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
