import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { portfolioRoutes, siteOrigin } from '../support/data';

type Link = { href: string; type?: string };
type LinksetEntry = { anchor: string; item?: Link[]; 'service-doc'?: Link[] };
type CatalogEntry = { identifier: string; displayName: string; type: string; url?: string; data?: unknown; representativeQueries: string[] };

/** Discovery documents use public URLs. The tests fetch the same path from the local server. */
const localPath = (url: string) => {
  const parsed = new URL(url, siteOrigin);
  expect(parsed.origin).toBe(siteOrigin);
  return parsed.pathname + parsed.search;
};

async function getJson(request: APIRequestContext, path: string, contentType: string) {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  expect(response.headers()['content-type'], path).toBe(contentType);
  expect(response.headers()['access-control-allow-origin'], path).toBe('*');
  return response.json();
}

test.describe('API catalog', () => {
  test('the homepage and the catalog itself point to the API catalog in a Link header', async ({ request }) => {
    for (const response of [await request.get('/'), await request.head('/.well-known/api-catalog')]) {
      expect(response.headers().link, response.url()).toBe('</.well-known/api-catalog>; rel="api-catalog"');
    }
    expect((await request.get('/skills')).headers().link).toBeUndefined();
  });

  test('the catalog is an RFC 9727 linkset that lists every public API and its documentation', async ({ request }) => {
    const { linkset } = await getJson(request, '/.well-known/api-catalog',
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"') as { linkset: LinksetEntry[] };
    const [catalog, ...apis] = linkset;
    expect(catalog.anchor).toBe(`${siteOrigin}/.well-known/api-catalog`);
    const listed = catalog.item?.map((link) => link.href);
    expect(listed).toEqual([`${siteOrigin}/api/portfolio/skills`, `${siteOrigin}/api/portfolio/presets`, `${siteOrigin}/api/hikes`]);
    expect(apis.map((api) => api.anchor)).toEqual(listed);

    // Every listed API answers with JSON, and its docs point at a heading the README really has.
    const readme = await readFile(new URL('../../README.md', import.meta.url), 'utf8');
    for (const api of apis) {
      const response = await request.get(localPath(api.anchor));
      expect(response.status(), api.anchor).toBe(200);
      expect(response.headers()['content-type'], api.anchor).toContain('application/json');
      expect(api['service-doc'], api.anchor).toEqual([{ href: 'https://github.com/AnnaSeve/sevelova-qa-showcase#api-and-email', type: 'text/html' }]);
    }
    expect(readme).toContain('\n## API and email\n');
  });
});

test.describe('Markdown for agents', () => {
  test('portfolio pages answer Accept: text/markdown with their content as Markdown', async ({ request }) => {
    for (const route of portfolioRoutes) {
      const [html, markdown] = await Promise.all([
        request.get(route),
        request.get(route, { headers: { Accept: 'text/markdown' } })
      ]);
      expect(markdown.status(), route).toBe(200);
      expect(markdown.headers()['content-type'], route).toBe('text/markdown; charset=utf-8');
      expect(markdown.headers().vary, route).toBe('Accept');
      expect(html.headers().vary, route).toBe('Accept');
      const text = await markdown.text();
      const title = /<title>([^<]+)<\/title>/.exec(await html.text())?.[1];
      expect(text.startsWith(`---\ntitle: ${JSON.stringify(title)}\n`), route).toBe(true);
      expect(text, route).toContain(`\nurl: ${siteOrigin}${route}\n---\n`);
      expect(text, route).toMatch(/^# \S/m);
      // No markup, drawings or controls leak into the Markdown.
      expect(text, route).not.toMatch(/<\/?[a-z][^>]*>/i);
      expect(text, route).not.toContain('Loading');
    }
  });

  test('the Markdown Skills page lists every skill in the catalogue, which the HTML page draws with script', async ({ request }) => {
    const text = await (await request.get('/skills', { headers: { Accept: 'text/markdown' } })).text();
    const skills: { name: string; description: string }[] = await (await request.get('/api/portfolio/skills')).json();
    expect(skills.length).toBeGreaterThan(10);
    for (const skill of skills) expect(text).toContain(`- **${skill.name}**: ${skill.description}`);
    expect(text).toContain('### Testing & quality assurance');
  });

  test('browsers and clients that prefer HTML still get HTML', async ({ request }) => {
    for (const accept of [
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'text/html, text/markdown;q=0.5',
      'text/markdown;q=0, */*'
    ]) {
      const response = await request.get('/', { headers: { Accept: accept } });
      expect(response.headers()['content-type'], accept).toBe('text/html; charset=utf-8');
    }
    const markdown = await request.get('/', { headers: { Accept: 'text/markdown, text/html;q=0.9' } });
    expect(markdown.headers()['content-type']).toBe('text/markdown; charset=utf-8');
  });

  test('pages without a Markdown version and missing pages ignore the Markdown request', async ({ request }) => {
    for (const path of ['/trailhead', '/case-studies/trailhead/tests', '/no-such-page']) {
      const response = await request.get(path, { headers: { Accept: 'text/markdown' } });
      expect(response.headers()['content-type'], path).toBe('text/html; charset=utf-8');
      expect(response.headers().vary, path).toBeUndefined();
    }
  });
});

test.describe('agent skills and AI catalog', () => {
  test('the agent skills index lists the API skill with a digest that matches the served SKILL.md', async ({ request }) => {
    const index = await getJson(request, '/.well-known/agent-skills/index.json', 'application/json');
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    expect(index.skills).toHaveLength(1);
    const [skill] = index.skills;
    expect(skill).toMatchObject({ name: 'sevelova-portfolio-api', type: 'skill-md', url: '/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md' });
    const response = await request.get(skill.url);
    expect(response.headers()['content-type']).toBe('text/markdown; charset=utf-8');
    const body = await response.body();
    expect(skill.digest).toBe(`sha256:${createHash('sha256').update(body).digest('hex')}`);
    const text = body.toString('utf8');
    expect(text).toContain(`---\nname: ${skill.name}\ndescription: ${skill.description}\n---`);
  });

  test('the SKILL.md documents only endpoints that answer as it says', async ({ request }) => {
    const text = await (await request.get('/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md')).text();
    const documented = Array.from(text.matchAll(/`GET (https:\/\/sevelova\.dev\/[^`]+)`/g), ([, url]) => url);
    expect(documented).toHaveLength(5);
    // Fill each {id} placeholder with a real id from the same API.
    const exampleIds: Record<string, string> = { '/api/portfolio/skills/': 'playwright', '/api/hikes/': 'ember' };
    for (const url of documented) {
      const path = localPath(url.replace('{id}', ''));
      const example = url.endsWith('{id}') ? path + exampleIds[path] : path;
      const response = await request.get(example);
      expect(response.status(), example).toBe(200);
      expect(response.headers()['content-type'], example).toContain('application/json');
    }
    expect((await request.get('/api/portfolio/skills?category=unknown')).status()).toBe(400);
    const skill = await (await request.get('/api/portfolio/skills/playwright')).json();
    expect(Object.keys(skill).sort()).toEqual(['category', 'description', 'id', 'name']);
  });

  test('the AI catalog describes the host and links entries that resolve with the declared type', async ({ request }) => {
    const catalog = await getJson(request, '/.well-known/ai-catalog.json', 'application/json');
    expect(catalog).toMatchObject({ specVersion: '1.0', host: { displayName: 'Anna Ševelová', identifier: `${siteOrigin}/` } });
    const entries: CatalogEntry[] = catalog.entries;
    expect(entries.map((entry) => entry.identifier)).toEqual([
      'urn:air:sevelova.dev:api:catalog',
      'urn:air:sevelova.dev:skill:sevelova-portfolio-api'
    ]);
    for (const entry of entries) {
      expect(entry.identifier).toMatch(/^urn:air:sevelova\.dev:[a-z]+:[a-z0-9-]+$/);
      expect(entry.data, entry.identifier).toBeUndefined();
      expect(entry.representativeQueries.length, entry.identifier).toBeGreaterThanOrEqual(2);
      const response = await request.get(localPath(entry.url ?? ''));
      expect(response.status(), entry.identifier).toBe(200);
      expect(response.headers()['content-type'], entry.identifier).toContain(entry.type);
    }
  });
});
