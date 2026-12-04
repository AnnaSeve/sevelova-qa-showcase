import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../../dist/server/index.js';

test('contact quotas isolate clients, preserve the global cap, and refund a rejected delivery', async () => {
  const database = new DatabaseSync(':memory:');
  try {
    database.exec(await readFile(new URL('../../drizzle/0002_portfolio_contact_quota.sql', import.meta.url), 'utf8'));
    const DB = {
      prepare: (sql: string) => ({
        bind: (...values: (string | number)[]) => ({
          run: async () => ({ meta: { changes: Number(database.prepare(sql).run(...values).changes) } })
        })
      })
    };
    const contact = async (address: string, accepted = true) => {
      const origin = 'http://127.0.0.1:4173';
      const response = await worker.fetch(new Request(origin + '/api/portfolio/contact', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': address },
        body: JSON.stringify({ id: crypto.randomUUID(), name: 'Example', email: 'qa@example.test', message: '', skills: [] })
      }), { DB, sendPortfolioTestEmail: () => ({ ok: accepted }) });
      return response.status;
    };

    expect(await contact('192.0.2.1', false)).toBe(502);
    for (let count = 0; count < 3; count++) expect(await contact('192.0.2.1')).toBe(202);
    expect(await contact('192.0.2.1')).toBe(429);
    for (let client = 2; client <= 9; client++) {
      for (let count = 0; count < 3; count++) expect(await contact(`192.0.2.${client}`)).toBe(202);
    }
    const finalSlots = await Promise.all([
      contact('192.0.2.10'), contact('192.0.2.11'), contact('192.0.2.12'), contact('192.0.2.13')
    ]);
    expect(finalSlots.sort()).toEqual([202, 202, 202, 429]);
  } finally {
    database.close();
  }
});
