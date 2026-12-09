import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { portfolioRoutes, siteOrigin } from '../support/data';

type Link = { href: string; type?: string };
type LinksetEntry = { anchor: string; item?: Link[]; 'service-doc'?: Link[] };
type CatalogEntry = { identifier: string; displayName: string; type: string; url?: string; data?: unknown; representativeQueries: string[] };

const skillPath = '/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md';
const markdown = { Accept: 'text/markdown' };
const markdownType = 'text/markdown; charset=utf-8';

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

/** The visible text of each h1–h3 in <main>, in order, as the Markdown should repeat it. */
function htmlHeadings(html: string) {
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? '';
  return Array.from(main.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/g), ([, level, content]) =>
    `${'#'.repeat(Number(level))} ${content.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()}`);
}

/** Markdown headings with emphasis removed, for comparison with the HTML text. */
const markdownHeadings = (text: string) => Array.from(text.matchAll(/^(#{1,3} .+)$/gm), ([, heading]) => heading.replace(/[_*]/g, ''));

test.describe('API catalog', () => {
  test('the homepage and the catalog itself point to the API catalog in a Link header', async ({ request }) => {
    for (const response of [await request.get('/'), await request.head('/.well-known/api-catalog')]) {
      expect(response.headers().link, response.url()).toBe('</.well-known/api-catalog>; rel="api-catalog"');
    }
    expect((await request.get('/skills')).headers().link).toBeUndefined();
  });

  test('the catalog is an RFC 9727 linkset that lists every public API and where it is documented', async ({ request }) => {
    const { linkset } = await getJson(request, '/.well-known/api-catalog',
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"') as { linkset: LinksetEntry[] };
    const [catalog, ...apis] = linkset;
    expect(catalog.anchor).toBe(`${siteOrigin}/.well-known/api-catalog`);
    const listed = catalog.item?.map((link) => link.href);
    expect(listed).toEqual([`${siteOrigin}/api/portfolio/skills`, `${siteOrigin}/api/portfolio/presets`, `${siteOrigin}/api/hikes`]);
    expect(apis.map((api) => api.anchor)).toEqual(listed);

    for (const api of apis) {
      const response = await request.get(localPath(api.anchor));
      expect(response.status(), api.anchor).toBe(200);
      expect(response.headers()['content-type'], api.anchor).toContain('application/json');
      expect(api['service-doc'], api.anchor).toEqual([
        { href: `${siteOrigin}${skillPath}`, type: 'text/markdown' },
        { href: 'https://github.com/AnnaSeve/sevelova-qa-showcase#api-and-email', type: 'text/html' }
      ]);
    }
  });

  test('the README section the catalog links to exists', async () => {
    const readme = await readFile(new URL('../../README.md', import.meta.url), 'utf8');
    expect(readme).toContain('\n## API and email\n');
  });
});

test.describe('Markdown for agents', () => {
  test('portfolio pages answer Accept: text/markdown with front matter and the same headings as the page', async ({ request }) => {
    for (const route of portfolioRoutes) {
      const [html, md] = await Promise.all([request.get(route), request.get(route, { headers: markdown })]);
      expect(md.status(), route).toBe(200);
      expect(md.headers()['content-type'], route).toBe(markdownType);
      expect(md.headers().vary, route).toBe('Accept');
      expect(html.headers().vary, route).toBe('Accept');
      const page = await html.text();
      const text = await md.text();
      const title = /<title>([^<]+)<\/title>/.exec(page)?.[1];
      expect(text.startsWith(`---\ntitle: ${JSON.stringify(title)}\n`), route).toBe(true);
      expect(text, route).toContain(`\nurl: ${siteOrigin}${route}\n---\n`);
      // Every heading survives whole: a <br> inside one must not split it across lines.
      expect(markdownHeadings(text).filter((heading) => htmlHeadings(page).includes(heading)), route).toEqual(htmlHeadings(page));
      expect(text, route).not.toMatch(/<\/?[a-z][^>]*>/i);
    }
  });

  test('the Markdown Skills page lists the starters and every skill, which the HTML page loads with script', async ({ request }) => {
    const text = await (await request.get('/skills', { headers: markdown })).text();
    const skills: { name: string; description: string }[] = await (await request.get('/api/portfolio/skills')).json();
    const presets: { name: string; description: string }[] = await (await request.get('/api/portfolio/presets')).json();
    expect(skills.length).toBeGreaterThan(10);
    for (const skill of skills) expect(text).toContain(`- **${skill.name}**: ${skill.description}`);
    for (const preset of presets) expect(text).toContain(`- **${preset.name}**: ${preset.description}`);
    expect(text).toContain('## Skills catalogue\n\n### Testing & quality assurance\n\n- **Exploratory testing**');
    expect(text).toContain('Includes: Playwright, TypeScript,');
  });

  test('labels, controls and decorative parts stay out of the Markdown', async ({ request }) => {
    const home = await (await request.get('/', { headers: markdown })).text();
    for (const hidden of ['How I think', 'Selected skills', 'Reptile']) expect(home).not.toContain(hidden);
    const experience = await (await request.get('/experience', { headers: markdown })).text();
    expect(experience).toContain('**Axi · QA Lead — Multiregion website migration**');
  });

  test('a client gets Markdown only when it ranks Markdown at least as high as HTML', async ({ request }) => {
    const served = async (accept: string) => (await request.get('/', { headers: { Accept: accept } })).headers()['content-type'];
    for (const accept of ['text/markdown', 'text/markdown, text/html;q=0.9', 'text/markdown, */*', 'TEXT/MARKDOWN; charset=utf-8']) {
      expect(await served(accept), accept).toBe(markdownType);
    }
    for (const accept of [
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'text/html, text/markdown;q=0.5',
      'text/markdown;q=0.5, */*',
      'text/markdown;q=0.5, text/*',
      'text/markdown;q=0, */*',
      'text/markdown;q=oops',
      '*/*'
    ]) {
      expect(await served(accept), accept).toBe('text/html; charset=utf-8');
    }
  });

  test('pages without a Markdown version and missing pages ignore the Markdown request', async ({ request }) => {
    for (const path of ['/trailhead', '/case-studies/trailhead/tests', '/no-such-page']) {
      const response = await request.get(path, { headers: markdown });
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
    expect(skill).toMatchObject({ name: 'sevelova-portfolio-api', type: 'skill-md', url: skillPath });
    const response = await request.get(skill.url);
    expect(response.headers()['content-type']).toBe(markdownType);
    const body = await response.body();
    expect(skill.digest).toBe(`sha256:${createHash('sha256').update(body).digest('hex')}`);
    expect(body.toString('utf8')).toContain(`---\nname: ${skill.name}\ndescription: ${skill.description}\n---`);
  });

  test('the SKILL.md documents the fields each API really returns', async ({ request }) => {
    const text = await (await request.get(skillPath)).text();
    const fields = (value: object) => `\`{ ${Object.keys(value).join(', ')} }\``;
    const get = async (path: string) => (await request.get(path)).json();

    const [skill] = await get('/api/portfolio/skills');
    const [preset] = await get('/api/portfolio/presets');
    const [hike] = await get('/api/hikes');
    const ember = await get('/api/hikes/ember');
    expect(text).toContain(`\`GET ${siteOrigin}/api/portfolio/skills\` lists every skill as ${fields(skill)}`);
    expect(await get(`/api/portfolio/skills/${skill.id}`)).toEqual(skill);
    expect(text).toContain(`\`GET ${siteOrigin}/api/portfolio/skills/{id}\` returns one skill`);
    expect(text).toContain(`\`GET ${siteOrigin}/api/portfolio/presets\` lists curated skill sets as ${fields(preset)}`);
    expect(text).toContain(`\`GET ${siteOrigin}/api/hikes\` lists hike summaries: ${fields(hike)}`);
    const extra = Object.keys(ember).filter((key) => !(key in hike));
    expect(extra).toEqual(['duration', 'packing', 'itinerary']);
    expect(text).toContain(`\`GET ${siteOrigin}/api/hikes/{id}\` adds \`duration\`, \`packing\` and an ordered \`itinerary\` of ${fields(ember.itinerary[0])}`);
    // The documented error responses.
    expect(text).toContain('`400` with `{"error": "invalid_category"}`');
    expect(await get('/api/portfolio/skills?category=unknown')).toEqual({ error: 'invalid_category' });
    expect(await get('/api/hikes/unknown')).toEqual({ error: 'not_found' });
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
      expect(entry.data, entry.identifier).toBeUndefined();
      expect(entry.representativeQueries.length, entry.identifier).toBeGreaterThanOrEqual(2);
      const response = await request.get(localPath(entry.url ?? ''));
      expect(response.status(), entry.identifier).toBe(200);
      expect(response.headers()['content-type'], entry.identifier).toContain(entry.type);
    }
  });
});
