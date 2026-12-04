import { expect, test } from '@playwright/test';

// Each page has one preferred URL. Variants redirect permanently instead of serving duplicate content.
for (const [from, to] of [
  ['/index.html', '/trailhead'],
  ['/about-me/', '/about-me'],
  ['/hikes/ember/', '/hikes/ember'],
  ['/skills/?from=card', '/skills?from=card'],
  ['/python-speedrun', '/python-speedrun/'],
  ['/about', '/trailhead/about']
] as const) {
  test(`${from} redirects permanently to ${to}`, async ({ request }) => {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location).pathname + new URL(response.headers().location).search).toBe(to);
  });
}

test('unknown API paths answer 404 for any method, not 405', async ({ request }) => {
  for (const method of ['GET', 'POST', 'DELETE'] as const) {
    const response = await request.fetch('/api/does-not-exist', { method });
    expect(response.status(), method).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' });
  }
});
