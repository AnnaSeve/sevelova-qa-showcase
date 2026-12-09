import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';

type ToolSummary = { name: string; readOnly: boolean; schema: { required?: string[]; properties: Record<string, unknown> } };
type AgentWindow = Window & { registeredTools: { name: string; annotations?: { readOnlyHint?: boolean }; inputSchema: ToolSummary['schema']; execute(input: object): Promise<{ content: { type: string; text: string }[] }> }[] };

/** Stands in for a browser's WebMCP implementation and records what the page registers. */
async function installModelContext(page: Page, owner: 'document' | 'navigator' = 'document') {
  await page.addInitScript((target) => {
    const agentWindow = window as unknown as AgentWindow;
    agentWindow.registeredTools = [];
    const modelContext = { registerTool: (tool: AgentWindow['registeredTools'][number]) => { agentWindow.registeredTools.push(tool); return Promise.resolve(); } };
    Object.defineProperty(target === 'document' ? document : navigator, 'modelContext', { value: modelContext });
  }, owner);
}

const registeredTools = (page: Page) => page.evaluate(() => (window as unknown as AgentWindow).registeredTools.map(
  (tool): ToolSummary => ({ name: tool.name, readOnly: tool.annotations?.readOnlyHint === true, schema: tool.inputSchema })));

async function callTool(page: Page, name: string, input: object) {
  const result = await page.evaluate(async ([toolName, toolInput]) => {
    const tool = (window as unknown as AgentWindow).registeredTools.find((candidate) => candidate.name === toolName);
    if (!tool) throw new Error(`${toolName} is not registered`);
    return tool.execute(toolInput);
  }, [name, input] as const);
  expect(result.content).toHaveLength(1);
  expect(result.content[0].type).toBe('text');
  return JSON.parse(result.content[0].text);
}

test('portfolio pages register read-only skill tools that return the catalogue API data', async ({ page }) => {
  await installModelContext(page);
  await page.goto('/');
  await expect.poll(() => registeredTools(page)).toEqual([
    { name: 'search_qa_skills', readOnly: true, schema: expect.objectContaining({ properties: expect.objectContaining({ query: expect.anything(), category: expect.anything() }) }) },
    { name: 'list_shortlist_starters', readOnly: true, schema: expect.objectContaining({ properties: {} }) }
  ]);

  const matches: { id: string }[] = await callTool(page, 'search_qa_skills', { query: ' Playwright ' });
  expect(matches.map((skill) => skill.id)).toContain('playwright');
  const tools: { category: string }[] = await callTool(page, 'search_qa_skills', { category: 'tools' });
  expect(new Set(tools.map((skill) => skill.category))).toEqual(new Set(['tools']));
  const everything: unknown[] = await callTool(page, 'search_qa_skills', {});
  expect(everything.length).toBeGreaterThan(tools.length);
  const starters: { id: string; skills: string[] }[] = await callTool(page, 'list_shortlist_starters', {});
  expect(starters.map((starter) => starter.id)).toContain('cms-migration');
});

test('Trailhead registers read-only hike tools, found through navigator.modelContext in older builds', async ({ page }) => {
  await installModelContext(page, 'navigator');
  await page.goto('/trailhead');
  await expect.poll(async () => (await registeredTools(page)).map(({ name, readOnly }) => [name, readOnly])).toEqual([
    ['list_trailhead_hikes', true],
    ['get_trailhead_hike', true]
  ]);
  expect((await registeredTools(page))[1].schema.required).toEqual(['id']);

  const hikes: { id: string; available: number }[] = await callTool(page, 'list_trailhead_hikes', {});
  expect(hikes.map((hike) => hike.id)).toEqual(['cedar', 'ember', 'granite']);
  const ember = await callTool(page, 'get_trailhead_hike', { id: 'ember' });
  expect(ember).toMatchObject({ id: 'ember', name: 'Ember Ridge Traverse' });
  expect(ember.itinerary.length).toBeGreaterThan(0);
  await expect(page.evaluate(() => (window as unknown as AgentWindow).registeredTools[1].execute({ id: 'nope' }))).rejects.toThrow('not_found');
});

test('a WebMCP implementation that refuses registration does not break the page', async ({ page, skills }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'modelContext', { value: { registerTool: () => { throw new Error('registration refused'); } } });
  });
  await skills.goto();
  await skills.search.fill('playwright');
  await expect(skills.cards.first()).toBeVisible();
});
