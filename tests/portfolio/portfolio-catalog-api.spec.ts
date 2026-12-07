import { expect, test } from '@playwright/test';
import type { Preset, Skill } from '../support/api-types';

test('filters the catalogue and returns the matching skill detail', async ({ request }) => {
  const filtered = await request.get('/api/portfolio/skills', { params: { category: 'testing', q: '  structured data ' } });
  expect(filtered.status()).toBe(200);
  expect(filtered.headers()['content-type']).toContain('application/json');
  expect(await filtered.json()).toEqual([
    expect.objectContaining({ id: 'seo', category: 'testing', name: 'Technical SEO testing' })
  ]);
  const detail = await request.get('/api/portfolio/skills/seo');
  expect(detail.status()).toBe(200);
  expect(await detail.json()).toMatchObject({ id: 'seo', name: 'Technical SEO testing' });
  expect((await request.get('/api/portfolio/skills/missing')).status()).toBe(404);
  expect((await request.get('/api/portfolio/skills', { params: { category: 'missing' } })).status()).toBe(400);
});

test('every shortlist starter points to skills in the catalogue', async ({ request }) => {
  const [starters, catalogue] = await Promise.all([
    request.get('/api/portfolio/presets'),
    request.get('/api/portfolio/skills')
  ]);
  expect(starters.status()).toBe(200);
  expect(catalogue.status()).toBe(200);

  const skills: Skill[] = await catalogue.json();
  const ids = new Set(skills.map((skill) => skill.id));
  expect(ids.size).toBe(skills.length);
  for (const field of ['name', 'description'] as const) {
    expect(new Set(skills.map((skill) => skill[field].trim().toLowerCase())).size).toBe(skills.length);
  }
  const presets: Preset[] = await starters.json();
  expect(presets.map((preset) => [preset.id, preset.skills.length])).toEqual([
    ['web-release', 6], ['cms-migration', 7], ['test-automation', 7], ['autonomous-qa', 7],
    ['head-to-toe-testing', 8], ['technical-investigation', 5], ['beyond-functional', 8]
  ]);
  expect(ids.has('autonomous-qa')).toBe(false);
  expect(ids.has('whole-product-qa')).toBe(false);
  for (const preset of presets) {
    expect(new Set(preset.skills).size).toBe(preset.skills.length);
    expect(preset.skills.every((id) => ids.has(id))).toBe(true);
  }
});
