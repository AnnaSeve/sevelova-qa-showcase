import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('reserves shared capacity atomically, isolates visitor history, and releases spots on cancellation', async ({ playwright, baseURL }) => {
  const first = await playwright.request.newContext({ baseURL });
  const second = await playwright.request.newContext({ baseURL });
  const attempts = [first, second].map((client, index) => ({
    client,
    data: { id: randomUUID(), tripId: 'cedar', guest: `Demo visitor ${index + 1}`, quantity: 4, total: 1 }
  }));

  try {
    expect((await first.get('/api/reservations')).status()).toBe(401);
    for (const { client } of attempts) expect((await client.get('/api/session')).status()).toBe(200);

    const invalid = await first.post('/api/reservations', { data: { ...attempts[0].data, quantity: 1.5 } });
    expect(invalid.status()).toBe(422);

    const results = await Promise.all(attempts.map(({ client, data }) => client.post('/api/reservations', { data })));
    expect(results.map((response) => response.status()).sort()).toEqual([201, 409]);
    const winnerIndex = results.findIndex((response) => response.status() === 201);
    const winner = attempts[winnerIndex];
    const other = attempts[1 - winnerIndex];

    expect(await results[winnerIndex].json()).toMatchObject({ id: winner.data.id, quantity: 4, total: 96 });
    expect(await (await winner.client.get('/api/reservations')).json()).toHaveLength(1);
    expect(await (await other.client.get('/api/reservations')).json()).toEqual([]);
    expect((await other.client.delete(`/api/reservations/${winner.data.id}`)).status()).toBe(404);

    expect((await winner.client.post('/api/reservations', { data: winner.data })).status()).toBe(200);
    expect(await (await winner.client.get('/api/reservations')).json()).toHaveLength(1);
    expect((await winner.client.delete(`/api/reservations/${winner.data.id}`)).status()).toBe(204);

    const afterCancellation = await other.client.post('/api/reservations', { data: other.data });
    expect(afterCancellation.status()).toBe(201);
  } finally {
    await Promise.all(attempts.map(async ({ client, data }) => {
      await client.delete(`/api/reservations/${data.id}`);
      await client.dispose();
    }));
  }
});
