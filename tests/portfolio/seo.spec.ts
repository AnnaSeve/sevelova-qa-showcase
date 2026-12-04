import { expect, test } from '@playwright/test';

test('robots.txt allows crawling and advertises the public sitemap', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toMatch(/^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/sevelova\.dev\/sitemap\.xml\n$/);
});

test('the sitemap lists the portfolio pages and case study demos on the public domain', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(sitemap.headers()['content-type']).toContain('application/xml');

  const xml = await sitemap.text();
  expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  const locations = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
  const routes = ['/', '/about-me', '/case-studies', '/skills', '/experience', '/trailhead', '/python-speedrun/'];
  expect(locations).toEqual(routes.map((route) => 'https://sevelova.dev' + route));
  const responses = await Promise.all(routes.map((route) => request.get(route)));
  expect(responses.map((response) => response.status())).toEqual(routes.map(() => 200));
});
