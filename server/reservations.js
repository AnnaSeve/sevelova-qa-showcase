import { hikesById } from './hikes.js';
import { json, readJsonBody, unsupported } from './http.js';
import { requestIdPattern } from './request-id.js';

const sessionCookie = 'trailhead_visitor';
const demoEmail = 'guest@trailhead.example';
const demoPassword = 'TrailheadDemo!';
const reservationColumns = 'id, trip_id AS tripId, guest, quantity, total';
// Demo bookings are held for an hour, so nobody can sell out the public demo for good.
export const reservationHoldMs = 60 * 60 * 1000;

const sessionSeconds = 24 * 60 * 60;

export async function releaseExpired(db) {
  await db.prepare('DELETE FROM reservations WHERE created_at <= ?').bind(Date.now() - reservationHoldMs).run();
  await db.prepare('DELETE FROM visitor_sessions WHERE expires_at <= ?').bind(Date.now()).run();
  await db.prepare(`
    DELETE FROM visitors WHERE NOT EXISTS (SELECT 1 FROM reservations WHERE visitor_id = visitors.id)
      AND NOT EXISTS (SELECT 1 FROM visitor_sessions WHERE owner = visitors.id)
  `).run();
}

// A cookie alone doesn't touch the database. Its token only gets a row once the visitor books or
// signs in, so crawlers and drive-by visits can't fill D1. A well-formed token without a live row
// is an empty guest session: it owns nothing, so a stale or guessed cookie sees nothing.
async function findVisitor(request, db) {
  const cookie = request.headers.get('Cookie') ?? '';
  const token = cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1);
  if (!token || !requestIdPattern.test(token)) return null;
  const row = await db.prepare('SELECT owner AS id, signed_in, token FROM visitor_sessions WHERE token = ? AND expires_at > ?')
    .bind(token, Date.now()).first();
  return row ?? { id: null, signed_in: 0, token };
}

// Gives an unsaved guest token its row, the first time something needs to belong to it.
async function storeGuest(db, visitor) {
  if (visitor.id) return visitor;
  const owner = crypto.randomUUID();
  const now = Date.now();
  await db.prepare(`
    INSERT INTO visitor_sessions (token, owner, signed_in, expires_at) VALUES (?, ?, 0, ?)
    ON CONFLICT(token) DO UPDATE SET owner = excluded.owner, signed_in = 0, expires_at = excluded.expires_at
    WHERE visitor_sessions.expires_at <= ?
  `).bind(visitor.token, owner, now + sessionSeconds * 1000, now).run();
  return db.prepare('SELECT owner AS id, signed_in, token FROM visitor_sessions WHERE token = ?').bind(visitor.token).first();
}

function sessionResponse(request, token, signedIn) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return json({ signedIn }, 200, {
    'Set-Cookie': `${sessionCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionSeconds}${secure}`
  });
}

export async function session(request, db, method) {
  const visitor = await findVisitor(request, db);
  if (method === 'GET') {
    if (visitor) return json({ signedIn: Boolean(visitor.signed_in) });
    return sessionResponse(request, crypto.randomUUID(), false);
  }
  if (method !== 'POST' && method !== 'DELETE') return unsupported('GET, POST, DELETE');
  if (!visitor) return json({ error: 'session_required' }, 401);

  if (method === 'POST') {
    const body = await readJsonBody(request);
    if (body instanceof Response) return body;
    if (typeof body?.email !== 'string' || body.email.trim().toLowerCase() !== demoEmail || body.password !== demoPassword) {
      return json({ error: 'invalid_credentials' }, 401);
    }
  }

  // Every sign-in and sign-out issues a new token, so the previous cookie stops working.
  const signedIn = method === 'POST';
  const token = crypto.randomUUID();
  const expiresAt = Date.now() + sessionSeconds * 1000;
  if (!visitor.id) {
    // Signing out of a session that was never stored only needs a fresh cookie.
    if (signedIn) {
      await db.prepare('INSERT INTO visitor_sessions (token, owner, signed_in, expires_at) VALUES (?, ?, 1, ?)')
        .bind(token, crypto.randomUUID(), expiresAt).run();
    }
    return sessionResponse(request, token, signedIn);
  }
  const rotated = await db.prepare('UPDATE visitor_sessions SET token = ?, signed_in = ?, expires_at = ? WHERE token = ? AND expires_at > ?')
    .bind(token, Number(signedIn), expiresAt, visitor.token, Date.now()).run();
  if (!rotated.meta.changes) return json({ error: 'session_required' }, 401);
  return sessionResponse(request, token, signedIn);
}

function reservationPayload(row) {
  return { ...row, tripName: hikesById.get(row.tripId)?.name ?? row.tripId };
}

async function reserve(request, db, guestOrVisitor) {
  const body = await readJsonBody(request);
  if (body instanceof Response) return body;
  const trip = hikesById.get(body?.tripId);
  if (!trip) return json({ error: 'not_found' }, 404);

  const guest = typeof body.guest === 'string' ? body.guest.trim() : '';
  if (!guest || guest.length > 80 || !Number.isSafeInteger(body.quantity) || body.quantity < 1 ||
      typeof body.id !== 'string' || !requestIdPattern.test(body.id)) {
    return json({ error: 'invalid_reservation' }, 422);
  }

  const total = trip.price * body.quantity;
  const visitor = await storeGuest(db, guestOrVisitor);
  await db.prepare('INSERT INTO visitors (id) VALUES (?) ON CONFLICT(id) DO NOTHING').bind(visitor.id).run();
  const result = await db.prepare(`
    INSERT INTO reservations (id, visitor_id, signed_in, trip_id, guest, quantity, total, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?
    WHERE ? <= ? - (SELECT COALESCE(SUM(quantity), 0) FROM reservations WHERE trip_id = ? AND created_at > ?)
    ON CONFLICT(id) DO UPDATE SET visitor_id = excluded.visitor_id, signed_in = excluded.signed_in,
      trip_id = excluded.trip_id, guest = excluded.guest, quantity = excluded.quantity,
      total = excluded.total, created_at = excluded.created_at
    WHERE reservations.created_at <= ?
  `).bind(body.id, visitor.id, visitor.signed_in, trip.id, guest, body.quantity, total, Date.now(),
    body.quantity, trip.capacity, trip.id, Date.now() - reservationHoldMs, Date.now() - reservationHoldMs).run();

  if (result.meta.changes) {
    return json(reservationPayload({ id: body.id, tripId: trip.id, guest, quantity: body.quantity, total }), 201);
  }
  const existing = await db.prepare(`
    SELECT ${reservationColumns}, visitor_id AS visitorId, signed_in AS signedIn FROM reservations WHERE id = ? AND created_at > ?
  `).bind(body.id, Date.now() - reservationHoldMs).first();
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
  if (detail) {
    const result = await db.prepare('DELETE FROM reservations WHERE id = ? AND visitor_id = ? AND signed_in = ? AND created_at > ?')
      .bind(detail[1], visitor.id, visitor.signed_in, Date.now() - reservationHoldMs).run();
    return result.meta.changes ? new Response(null, { status: 204 }) : json({ error: 'not_found' }, 404);
  }
  if (method === 'POST') return reserve(request, db, visitor);
  const { results } = await db.prepare(`
    SELECT ${reservationColumns} FROM reservations WHERE visitor_id = ? AND signed_in = ? AND created_at > ?
    ORDER BY created_at DESC, id
  `).bind(visitor.id, visitor.signed_in, Date.now() - reservationHoldMs).all();
  return json(results.map(reservationPayload));
}

export async function availableHikes(db) {
  const { results } = await db.prepare('SELECT trip_id, SUM(quantity) AS reserved FROM reservations WHERE created_at > ? GROUP BY trip_id').bind(Date.now() - reservationHoldMs).all();
  const reserved = new Map(results.map((row) => [row.trip_id, row.reserved]));
  return (trip) => ({ ...trip, available: Math.max(0, trip.capacity - (reserved.get(trip.id) ?? 0)) });
}
