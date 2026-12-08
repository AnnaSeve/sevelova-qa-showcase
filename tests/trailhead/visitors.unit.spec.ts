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

test('visiting the demo stores nothing until the visitor books', async ({ worker }) => {
  for (let visit = 0; visit < 3; visit++) await newVisitor(worker);
  const cookie = await newVisitor(worker);
  expect(cookie).toMatch(/^trailhead_visitor=/);
  expect((await worker.call('/api/reservations', { headers: { Cookie: cookie } })).status).toBe(200);
  expect(worker.query('SELECT token FROM visitor_sessions')).toEqual([]);
  expect(worker.query('SELECT id FROM visitors')).toEqual([]);

  expect((await book(worker, cookie, { id: crypto.randomUUID(), tripId: 'cedar', guest: 'Alex', quantity: 1 })).status).toBe(201);
  expect(worker.query('SELECT token FROM visitor_sessions')).toHaveLength(1);
  expect(worker.query('SELECT id FROM visitors')).toHaveLength(1);
});

test('cleanup removes expired bookings and retains their owner until the session expires', async ({ worker, clock }) => {
  const cookie = await newVisitor(worker);
  await book(worker, cookie, { id: crypto.randomUUID(), tripId: 'cedar', guest: 'Alex', quantity: 1 });
  clock.advance(61 * 60 * 1000);
  await worker.cleanup();
  expect(worker.query('SELECT id FROM reservations')).toEqual([]);
  expect(worker.query('SELECT id FROM visitors')).toHaveLength(1);
  clock.advance(24 * 60 * 60 * 1000);
  await worker.cleanup();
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

test('signing in and out issues a new cookie, and old cookies see none of the bookings', async ({ worker }) => {
  const guest = await newVisitor(worker);
  const login = await worker.call('/api/session', {
    method: 'POST', headers: { Cookie: guest },
    body: JSON.stringify({ email: 'guest@trailhead.example', password: 'TrailheadDemo!' })
  });
  const signedIn = login.headers.get('Set-Cookie')?.split(';')[0] ?? '';
  expect(signedIn).toMatch(/^trailhead_visitor=/);
  expect(signedIn).not.toBe(guest);
  expect((await book(worker, signedIn, { id: crypto.randomUUID(), tripId: 'cedar', guest: 'Alex', quantity: 1 })).status).toBe(201);

  const bookings = async (cookie: string) =>
    (await worker.call('/api/reservations', { headers: { Cookie: cookie } })).json();
  expect(await bookings(signedIn)).toHaveLength(1);
  expect(await bookings(guest)).toEqual([]);
  expect(await bookings('trailhead_visitor=' + crypto.randomUUID())).toEqual([]);

  const logout = await worker.call('/api/session', { method: 'DELETE', headers: { Cookie: signedIn } });
  expect(logout.status).toBe(200);
  expect(logout.headers.get('Set-Cookie')?.split(';')[0]).not.toBe(signedIn);
  expect(await bookings(signedIn)).toEqual([]);
});

test('rejects oversized JSON before parsing, including requests without a declared length', async ({ worker }) => {
  const cookie = await newVisitor(worker);
  for (const path of ['/api/portfolio/contact', '/api/session', '/api/reservations']) {
    const response = await worker.call(path, {
      method: 'POST', headers: { Cookie: cookie, Origin: 'http://127.0.0.1:4173', 'Content-Type': 'application/json' },
      body: 'x'.repeat(16385)
    });
    expect(response.status, path).toBe(413);
  }
});
