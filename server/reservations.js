import { hikesById } from './hikes.js';
import { json, unsupported } from './http.js';
import { requestIdPattern } from './request-id.js';

const sessionCookie = 'trailhead_visitor';
const demoEmail = 'guest@trailhead.example';
const demoPassword = 'TrailheadDemo!';
const reservationColumns = 'id, trip_id AS tripId, guest, quantity, total';
// Demo bookings are held for an hour, so nobody can sell out the public demo for good.
export const reservationHoldMs = 60 * 60 * 1000;

async function releaseExpired(db) {
  await db.prepare('DELETE FROM reservations WHERE created_at <= ?').bind(Date.now() - reservationHoldMs).run();
  // Guests who never signed in and have nothing booked no longer need a row.
  await db.prepare(`
    DELETE FROM visitors WHERE signed_in = 0 AND NOT EXISTS (SELECT 1 FROM reservations WHERE visitor_id = visitors.id)
  `).run();
}

// The cookie alone identifies a visitor. A database row is only created once the visitor signs in
// or books, so crawlers and drive-by visits don't fill the database.
async function findVisitor(request, db) {
  const cookie = request.headers.get('Cookie') ?? '';
  const token = cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith(sessionCookie + '='));
  const id = token?.slice(sessionCookie.length + 1);
  if (!id || !requestIdPattern.test(id)) return null;
  const row = await db.prepare('SELECT id, signed_in FROM visitors WHERE id = ?').bind(id).first();
  return row ?? { id, signed_in: 0 };
}

async function storeVisitor(db, id, signedIn) {
  await db.prepare(`
    INSERT INTO visitors (id, signed_in) VALUES (?, ?)
    ON CONFLICT(id) DO UPDATE SET signed_in = excluded.signed_in
  `).bind(id, Number(signedIn)).run();
}

export async function session(request, db, method) {
  const visitor = await findVisitor(request, db);
  if (method === 'GET') {
    if (visitor) return json({ signedIn: Boolean(visitor.signed_in) });
    const id = crypto.randomUUID();
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return json({ signedIn: false }, 200, {
      'Set-Cookie': `${sessionCookie}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`
    });
  }
  if (method !== 'POST' && method !== 'DELETE') return unsupported('GET, POST, DELETE');
  if (!visitor) return json({ error: 'session_required' }, 401);

  if (method === 'POST') {
    const body = await request.json().catch(() => null);
    if (typeof body?.email !== 'string' || body.email.trim().toLowerCase() !== demoEmail || body.password !== demoPassword) {
      return json({ error: 'invalid_credentials' }, 401);
    }
  }

  const signedIn = method === 'POST';
  await storeVisitor(db, visitor.id, signedIn);
  return json({ signedIn });
}

function reservationPayload(row) {
  return { ...row, tripName: hikesById.get(row.tripId)?.name ?? row.tripId };
}

async function reserve(request, db, visitor) {
  const body = await request.json().catch(() => null);
  const trip = hikesById.get(body?.tripId);
  if (!trip) return json({ error: 'not_found' }, 404);

  const guest = typeof body.guest === 'string' ? body.guest.trim() : '';
  if (!guest || guest.length > 80 || !Number.isSafeInteger(body.quantity) || body.quantity < 1 ||
      typeof body.id !== 'string' || !requestIdPattern.test(body.id)) {
    return json({ error: 'invalid_reservation' }, 422);
  }

  const total = trip.price * body.quantity;
  await db.prepare('INSERT INTO visitors (id) VALUES (?) ON CONFLICT(id) DO NOTHING').bind(visitor.id).run();
  const result = await db.prepare(`
    INSERT INTO reservations (id, visitor_id, signed_in, trip_id, guest, quantity, total, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?
    WHERE ? <= ? - (SELECT COALESCE(SUM(quantity), 0) FROM reservations WHERE trip_id = ?)
    ON CONFLICT(id) DO NOTHING
  `).bind(body.id, visitor.id, visitor.signed_in, trip.id, guest, body.quantity, total, Date.now(),
    body.quantity, trip.capacity, trip.id).run();

  if (result.meta.changes) {
    return json(reservationPayload({ id: body.id, tripId: trip.id, guest, quantity: body.quantity, total }), 201);
  }
  const existing = await db.prepare(`
    SELECT ${reservationColumns}, visitor_id AS visitorId, signed_in AS signedIn FROM reservations WHERE id = ?
  `).bind(body.id).first();
  if (existing) {
    const sameRequest = existing.visitorId === visitor.id && existing.signedIn === visitor.signed_in &&
      existing.tripId === trip.id && existing.guest === guest && existing.quantity === body.quantity;
    if (sameRequest) {
      const { visitorId, signedIn, ...reservation } = existing;
      return json(reservationPayload(reservation));
    }
    // The client chose an ID that is already taken. Say so, instead of blaming capacity.
    return json({ error: 'id_conflict' }, 409);
  }
  return json({ error: 'capacity_unavailable' }, 409);
}

export async function reservationApi(request, db, path, method) {
  const detail = /^\/api\/reservations\/([a-f0-9-]{36})$/.exec(path);
  if (path !== '/api/reservations' && !detail) return json({ error: 'not_found' }, 404);
  if (detail ? method !== 'DELETE' : method !== 'GET' && method !== 'POST') {
    return unsupported(detail ? 'DELETE' : 'GET, POST');
  }

  const visitor = await findVisitor(request, db);
  if (!visitor) return json({ error: 'session_required' }, 401);
  await releaseExpired(db);
  if (detail) {
    const result = await db.prepare('DELETE FROM reservations WHERE id = ? AND visitor_id = ? AND signed_in = ?')
      .bind(detail[1], visitor.id, visitor.signed_in).run();
    return result.meta.changes ? new Response(null, { status: 204 }) : json({ error: 'not_found' }, 404);
  }
  if (method === 'POST') return reserve(request, db, visitor);
  const { results } = await db.prepare(`
    SELECT ${reservationColumns} FROM reservations WHERE visitor_id = ? AND signed_in = ?
    ORDER BY created_at DESC, id
  `).bind(visitor.id, visitor.signed_in).all();
  return json(results.map(reservationPayload));
}

export async function availableHikes(db) {
  await releaseExpired(db);
  const { results } = await db.prepare('SELECT trip_id, SUM(quantity) AS reserved FROM reservations GROUP BY trip_id').all();
  const reserved = new Map(results.map((row) => [row.trip_id, row.reserved]));
  return (trip) => ({ ...trip, available: Math.max(0, trip.capacity - (reserved.get(trip.id) ?? 0)) });
}
