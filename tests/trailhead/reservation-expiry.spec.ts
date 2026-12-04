import { expect, test } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../../dist/server/index.js';

test('demo bookings release their spots after an hour so nobody can sell out the demo for good', async () => {
  const database = new DatabaseSync(':memory:');
  const realNow = Date.now;
  try {
    const migrations = new URL('../../drizzle/', import.meta.url);
    for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
      database.exec(await readFile(new URL(file, migrations), 'utf8'));
    }
    const DB = {
      prepare: (sql: string) => {
        const statement = database.prepare(sql);
        return {
          bind: (...values: (string | number)[]) => ({
            first: async () => statement.get(...values) ?? null,
            all: async () => ({ results: statement.all(...values) }),
            run: async () => ({ meta: { changes: Number(statement.run(...values).changes) } })
          }),
          all: async () => ({ results: statement.all() })
        };
      }
    };
    const origin = 'http://127.0.0.1:4173';
    const call = (path: string, init: RequestInit = {}, cookie = '') =>
      worker.fetch(new Request(origin + path, { ...init, headers: { Cookie: cookie, 'Content-Type': 'application/json' } }), { DB });
    const available = async () => {
      const hikes = await (await call('/api/hikes')).json();
      return hikes.find((hike: { id: string }) => hike.id === 'ember').available;
    };

    let now = realNow();
    Date.now = () => now;
    const session = await call('/api/session');
    const cookie = session.headers.get('Set-Cookie')!.split(';')[0];
    const booking = { id: crypto.randomUUID(), tripId: 'ember', guest: 'Spot hoarder', quantity: 4 };
    expect((await call('/api/reservations', { method: 'POST', body: JSON.stringify(booking) }, cookie)).status).toBe(201);
    expect(await available()).toBe(0);

    now += 59 * 60 * 1000;
    expect(await available()).toBe(0);

    now += 2 * 60 * 1000;
    expect(await available()).toBe(4);
    expect(await (await call('/api/reservations', {}, cookie)).json()).toEqual([]);
  } finally {
    Date.now = realNow;
    database.close();
  }
});
