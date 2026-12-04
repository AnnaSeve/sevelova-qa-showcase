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

test('the origin serves a favicon fallback for raw documents', async ({ request }) => {
  const favicon = await request.get('/favicon.ico');
  expect(favicon.ok()).toBe(true);
  expect(favicon.headers()['content-type']).toContain('image/');
  expect((await favicon.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
});

test('sitemap pages declare the same preferred URL in canonical and social tags', async ({ request }) => {
  const routes = ['/', '/about-me', '/case-studies', '/skills', '/experience', '/trailhead', '/python-speedrun/'];
  for (const route of routes) {
    const response = await request.get(route + '?source=preview');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const url = 'https://sevelova.dev' + route;
    expect(html.match(/<link rel="canonical" href="[^"]+">/g)).toEqual([`<link rel="canonical" href="${url}">`]);
    expect(html).toContain(`<meta property="og:url" content="${url}">`);
    expect(html).toContain('<meta property="og:image" content="https://sevelova.dev/portfolio-social.jpg">');
  }
  expect(await (await request.get('/hikes/ember')).text()).not.toContain('rel="canonical"');
  expect(await (await request.get('/missing-page')).text()).not.toContain('rel="canonical"');
});

test('Home and About me publish connected website and profile structured data', async ({ page }) => {
  await page.goto('/');
  const website = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(website).toMatchObject({
    '@type': 'WebSite', name: 'Anna Ševelová', url: 'https://sevelova.dev/'
  });
  await page.goto('/about-me');
  const profile = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(profile).toMatchObject({
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      '@id': website.publisher['@id'],
      name: 'Anna Ševelová',
      sameAs: ['https://www.linkedin.com/in/anna-sevelova/']
    }
  });
});

test('fonts are preloaded and cached long-term so text never flashes in a fallback font', async ({ page, request }) => {
  await page.goto('/');
  const preloads = await page.locator('link[rel="preload"][as="font"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(preloads).toHaveLength(2);
  for (const href of preloads) {
    const response = await request.get(href!);
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  }
  expect((await request.get('/fonts/portfolio.css')).headers()['cache-control']).toBe('public, max-age=86400');
});
