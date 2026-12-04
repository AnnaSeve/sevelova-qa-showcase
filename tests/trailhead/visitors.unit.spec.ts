import { expect } from '@playwright/test';
import { workerTest as test, type WorkerHarness } from '../support/worker';

async function newVisitor(worker: WorkerHarness) {
  const session = await worker.call('/api/session');
  return session.headers.get('Set-Cookie')?.split(';')[0] ?? '';
}

function book(worker: WorkerHarness, cookie: string, booking: Record<string, unknown>) {
  return worker.call('/api/reservations', {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(booking)
  });
}

test('visiting the demo stores nothing until the visitor books or signs in', async ({ worker }) => {
  const cookie = await newVisitor(worker);
  expect(cookie).toMatch(/^trailhead_visitor=/);
  expect(worker.query('SELECT id FROM visitors')).toEqual([]);
  expect((await worker.call('/api/reservations', { headers: { Cookie: cookie } })).status).toBe(200);
  expect(worker.query('SELECT id FROM visitors')).toEqual([]);

  expect((await book(worker, cookie, { id: crypto.randomUUID(), tripId: 'cedar', guest: 'Alex', quantity: 1 })).status).toBe(201);
  expect(worker.query('SELECT id FROM visitors')).toHaveLength(1);
});

test('guests with nothing booked are removed once their bookings expire', async ({ worker, clock }) => {
  const cookie = await newVisitor(worker);
  await book(worker, cookie, { id: crypto.randomUUID(), tripId: 'cedar', guest: 'Alex', quantity: 1 });
  clock.advance(61 * 60 * 1000);
  await worker.call('/api/hikes');
  expect(worker.query('SELECT id FROM visitors')).toEqual([]);
});

test('reusing another visitor’s reservation ID is reported as an ID conflict, not as sold out', async ({ worker }) => {
  const id = crypto.randomUUID();
  const first = await newVisitor(worker);
  const second = await newVisitor(worker);
  expect((await book(worker, first, { id, tripId: 'cedar', guest: 'Alex', quantity: 1 })).status).toBe(201);

  const clash = await book(worker, second, { id, tripId: 'cedar', guest: 'Sam', quantity: 1 });
  expect(clash.status).toBe(409);
  expect(await clash.json()).toEqual({ error: 'id_conflict' });
});

test('reservation IDs must be real UUIDs', async ({ worker }) => {
  const cookie = await newVisitor(worker);
  const response = await book(worker, cookie, { id: '-'.repeat(36), tripId: 'cedar', guest: 'Alex', quantity: 1 });
  expect(response.status).toBe(422);
});
