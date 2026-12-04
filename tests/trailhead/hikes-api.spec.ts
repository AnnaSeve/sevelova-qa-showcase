import { expect, test } from '@playwright/test';
import type { HikeSummary } from '../support/api-types';

test('GET /api/hikes returns bookable and sold-out hike summaries as JSON', async ({ request }) => {
  const response = await request.get('/api/hikes');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');

  const hikes: HikeSummary[] = await response.json();
  expect(hikes.map((hike) => hike.id)).toEqual(['cedar', 'ember', 'granite']);
  expect(hikes).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'ember', difficulty: 'Moderate', price: 38, capacity: 4 }),
    expect.objectContaining({ id: 'granite', capacity: 0 })
  ]));
  expect(hikes.every((hike) => !('itinerary' in hike))).toBe(true);
});

test('GET /api/hikes/ember returns the matching summary and ordered itinerary', async ({ request }) => {
  const response = await request.get('/api/hikes/ember');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');

  const hike = await response.json();
  expect(hike).toMatchObject({
    id: 'ember',
    name: 'Ember Ridge Traverse',
    duration: 'About 5 hours',
    packing: expect.stringContaining('water')
  });
  expect(hike.itinerary).toMatchObject([
    { time: '08:30', title: 'Meet at the meadow gate', description: expect.any(String) },
    { time: '10:15', title: 'Reach the ridgeline', description: expect.any(String) },
    { time: '12:00', title: 'Sheltered lunch stop', description: expect.any(String) }
  ]);
});

test('GET returns a JSON 404 for an unknown hike', async ({ request }) => {
  const response = await request.get('/api/hikes/unknown');
  expect(response.status()).toBe(404);
  expect(response.headers()['content-type']).toContain('application/json');
  expect(await response.json()).toEqual({ error: 'not_found' });
});

test('POST returns 405 with the supported methods', async ({ request }) => {
  const response = await request.post('/api/hikes');
  expect(response.status()).toBe(405);
  expect(response.headers().allow).toBe('GET, HEAD');
  expect(await response.json()).toEqual({ error: 'method_not_allowed' });
});

test('HEAD returns JSON headers and an empty body', async ({ request }) => {
  const response = await request.head('/api/hikes/ember');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');
  expect(await response.text()).toBe('');
});
