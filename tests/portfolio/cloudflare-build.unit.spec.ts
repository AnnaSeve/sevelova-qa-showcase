import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

// In production, Workers static assets answer first for the files the build copies there, and those
// responses skip the Worker's headers. This builds a fresh Cloudflare bundle and serves it the same way.
type Worker = { fetch(request: Request, env: Record<string, unknown>): Promise<Response> };

let output: string;
let worker: Worker;
const fromAssets: string[] = [];
const ASSETS = {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    try {
      const body = await readFile(join(output, 'assets', path));
      fromAssets.push(path);
      return new Response(body);
    } catch {
      return new Response('missing', { status: 404 });
    }
  }
};
const call = (path: string) => worker.fetch(new Request(`https://sevelova.dev${path}`), { ASSETS });

test.beforeAll(async () => {
  test.setTimeout(60_000);
  output = await mkdtemp(join(tmpdir(), 'sevelova-cloudflare-'));
  await promisify(execFile)(process.execPath, ['scripts/build.mjs', '--cloudflare', `--out=${output}`]);
  // The bundle is an ES module. Outside the repo, Node needs to be told so.
  await writeFile(join(output, 'package.json'), '{"type":"module"}');
  worker = (await import(pathToFileURL(join(output, 'index.js')).href)).default;
});

test.beforeEach(() => {
  fromAssets.length = 0;
});

test.afterAll(async () => {
  await rm(output, { recursive: true, force: true });
});

test('discovery documents stay in the Worker, so they keep their CORS and Link headers', async () => {
  expect(await readdir(join(output, 'assets'))).not.toContain('.well-known');
  for (const path of ['/.well-known/api-catalog', '/.well-known/ai-catalog.json', '/.well-known/agent-skills/index.json',
    '/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md']) {
    const response = await call(path);
    expect(response.status, path).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin'), path).toBe('*');
  }
  expect((await call('/.well-known/api-catalog')).headers.get('Link')).toBe('</.well-known/api-catalog>; rel="api-catalog"');
  expect(fromAssets).toEqual([]);
});

test('pages and their Markdown versions come from the Worker; scripts, including the WebMCP module, from static assets', async () => {
  const markdown = await worker.fetch(new Request('https://sevelova.dev/skills', { headers: { Accept: 'text/markdown' } }), { ASSETS });
  expect(markdown.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
  expect((await call('/')).headers.get('Content-Type')).toBe('text/html; charset=utf-8');
  expect(fromAssets).toEqual([]);

  for (const path of ['/webmcp.js', '/app.js', '/portfolio.js', '/robots.txt']) {
    expect((await call(path)).status, path).toBe(200);
  }
  expect(fromAssets).toEqual(['/webmcp.js', '/app.js', '/portfolio.js', '/robots.txt']);
  expect(await readFile(join(output, 'assets', 'app.js'), 'utf8')).toContain("from './webmcp.js'");
});
