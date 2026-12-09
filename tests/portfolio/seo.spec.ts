import { expect, test } from '../support/fixtures';
import { portfolioRoutes, siteOrigin, sitemapRoutes } from '../support/data';
import { fontPreloads, metaTag, structuredData } from '../support/helpers';

test.describe('crawling', () => {
  test('robots.txt allows crawling, states content signals and advertises the public sitemap', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBe(true);
    expect(robots.headers()['content-type']).toContain('text/plain');
    // Content signals: search and AI answers may use the site, model training may not.
    expect(await robots.text()).toBe(
      `User-agent: *\nContent-Signal: ai-train=no, search=yes, ai-input=yes\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`
    );
  });

  test('the sitemap lists every public page on the public domain and each one answers 200', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    expect(sitemap.headers()['content-type']).toContain('application/xml');
    const xml = await sitemap.text();
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">');
    const locations = Array.from(xml.matchAll(/<url><loc>(.*?)<\/loc>/g), (match) => match[1]);
    expect(locations).toEqual(sitemapRoutes.map((route) => siteOrigin + route));
    const statuses = await Promise.all(sitemapRoutes.map(async (route) => (await request.get(route)).status()));
    expect(statuses).toEqual(sitemapRoutes.map(() => 200));
  });

  test('the sitemap lists each photo of Anna under the page that shows it, and the photos are crawlable', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    const images: Record<string, string[]> = Object.fromEntries(Array.from(xml.matchAll(/<url><loc>(.*?)<\/loc>(.*?)<\/url>/g), ([, page, body]) =>
      [page, Array.from(body.matchAll(/<image:loc>(.*?)<\/image:loc>/g), (match) => match[1])] as const).filter(([, list]) => list.length));
    expect(images).toEqual({
      [`${siteOrigin}/`]: [`${siteOrigin}/anna-sevelova-with-geralt-blue-tongued-skink.webp`],
      [`${siteOrigin}/about-me`]: [`${siteOrigin}/anna-sevelova-qa-engineer-portrait.webp`]
    });
    for (const [page, [image]] of Object.entries(images)) {
      const path = new URL(image).pathname;
      expect(await (await request.get(new URL(page).pathname)).text(), page).toContain(`<img src="${path}" alt="Anna Ševelová, QA engineer,`);
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()['content-type'], path).toBe('image/webp');
      expect(response.headers()['x-robots-tag'], path).toBeUndefined();
    }
  });

  test('the old photo URLs redirect permanently to the descriptive filenames', async ({ request }) => {
    for (const [old, renamed] of [['/anna-portrait.webp', '/anna-sevelova-with-geralt-blue-tongued-skink.webp'], ['/anna-about.webp', '/anna-sevelova-qa-engineer-portrait.webp']]) {
      const response = await request.get(old, { maxRedirects: 0 });
      expect(response.status(), old).toBe(308);
      expect(new URL(response.headers().location).pathname, old).toBe(renamed);
    }
  });

  test('sitemap pages declare one canonical URL that matches og:url, ignoring query strings', async ({ request }) => {
    for (const route of sitemapRoutes) {
      const html = await (await request.get(`${route}?source=preview`)).text();
      const url = siteOrigin + route;
      expect(html.match(/<link rel="canonical" href="[^"]+">/g), route).toEqual([`<link rel="canonical" href="${url}">`]);
      expect(html, route).toContain(`<meta property="og:url" content="${url}">`);
      expect(html, route).toContain(`<meta property="og:image" content="${siteOrigin}/portfolio-social.jpg">`);
    }
    expect(await (await request.get('/missing-page')).text()).not.toContain('rel="canonical"');
  });
});

test.describe('page metadata', () => {
  test('portfolio pages have distinct descriptions that match their social tags', async ({ page }) => {
    const descriptions = new Set<string>();
    for (const route of portfolioRoutes) {
      await page.goto(route);
      const description = metaTag(page, 'description');
      await expect(description).toHaveAttribute('content', /\S/);
      const text = await description.getAttribute('content') ?? '';
      descriptions.add(text);
      await expect(metaTag(page, 'og:description')).toHaveAttribute('content', text);
      await expect(metaTag(page, 'twitter:title')).toHaveAttribute('content', await page.title());
      await expect(metaTag(page, 'twitter:card')).toHaveAttribute('content', 'summary_large_image');
      await expect(metaTag(page, 'og:type')).toHaveAttribute('content', route === '/about-me' ? 'profile' : 'website');
      await expect(metaTag(page, 'og:site_name')).toHaveAttribute('content', 'Anna Ševelová');
      await expect(metaTag(page, 'og:locale')).toHaveAttribute('content', 'en_GB');
    }
    expect(descriptions.size).toBe(portfolioRoutes.length);
  });

  test('the social image is a decodable 1200×630 picture', async ({ page }) => {
    await page.goto('/');
    const image = new URL(await metaTag(page, 'og:image').getAttribute('content') ?? '').pathname;
    const size = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, image);
    expect(size).toEqual([1200, 630]);
  });

  test('Home and About me publish the same Person, with her portrait, in connected structured data', async ({ page }) => {
    const portraitUrl = `${siteOrigin}/anna-sevelova-qa-engineer-portrait.webp`;
    const anna = {
      '@type': 'Person',
      '@id': `${siteOrigin}/#person`,
      name: 'Anna Ševelová',
      alternateName: 'Anna Sevelova',
      givenName: 'Anna',
      familyName: 'Ševelová',
      jobTitle: 'QA Engineer',
      knowsLanguage: ['cs', 'en', 'sk'],
      knowsAbout: expect.arrayContaining(['Payload CMS', 'Playwright', 'Technical SEO']),
      subjectOf: [{ '@type': 'PodcastEpisode', url: 'https://restarty.alica.dev/epizody/2023/anna-sevelova-v-testingu-som-sa-nasla/' }],
      sameAs: ['https://cz.linkedin.com/in/anna-sevelova', 'https://github.com/AnnaSeve', 'https://www.notum.tech/team/anna-sevelova'],
      worksFor: { '@type': 'Organization', name: 'NOTUM Technologies' },
      image: { '@type': 'ImageObject', '@id': `${siteOrigin}/#portrait`, contentUrl: portraitUrl, width: 733, height: 1100 }
    };
    await page.goto('/');
    const home = await structuredData(page);
    expect(home).toMatchObject({
      '@context': 'https://schema.org', '@type': 'ProfilePage', '@id': `${siteOrigin}/#profile`, url: `${siteOrigin}/`,
      mainEntity: anna,
      isPartOf: { '@type': 'WebSite', '@id': `${siteOrigin}/#website`, name: 'Anna Ševelová', url: `${siteOrigin}/`, publisher: { '@id': anna['@id'] } }
    });
    await page.goto('/about-me');
    const about = await structuredData(page);
    expect(about).toMatchObject({
      '@type': 'ProfilePage',
      '@id': `${siteOrigin}/about-me#profile`,
      isPartOf: { '@id': home.isPartOf['@id'] },
      primaryImageOfPage: { '@id': anna.image['@id'] },
      mainEntity: anna
    });
    // Both pages describe one entity, so the copies must not drift apart.
    expect(about.mainEntity).toEqual(home.mainEntity);
    await expect(page.getByRole('img', { name: about.mainEntity.image.caption })).toHaveAttribute('src', new URL(portraitUrl).pathname);
  });

  test('hike pages ship their own title and description before any script runs', async ({ request }) => {
    const html = await (await request.get('/hikes/ember')).text();
    expect(html).toContain('<title>Ember Ridge Traverse | Trailhead</title>');
    expect(html).toMatch(/<meta name="description" content="[^"]*Trailhead QA demo\.">/);
  });
});

test.describe('assets', () => {
  test('the origin serves SVG and ICO favicons', async ({ request }) => {
    expect((await request.get('/favicon.svg')).headers()['content-type']).toBe('image/svg+xml');
    const favicon = await request.get('/favicon.ico');
    expect(favicon.ok()).toBe(true);
    expect(favicon.headers()['content-type']).toContain('image/');
    expect((await favicon.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
  });

  test('fonts are preloaded and cached long-term so text never flashes in a fallback font', async ({ page, request }) => {
    await page.goto('/');
    await expect(fontPreloads(page)).toHaveCount(2);
    for (const href of await fontPreloads(page).evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))) {
      const response = await request.get(href);
      expect(response.ok(), href).toBe(true);
      expect(response.headers()['cache-control'], href).toBe('public, max-age=31536000, immutable');
    }
    expect((await request.get('/fonts/portfolio.css')).headers()['cache-control']).toBe('public, max-age=86400');
  });
});
