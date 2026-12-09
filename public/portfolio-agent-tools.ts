import { categories } from './portfolio-catalogue.js';

// WebMCP: browsers with an in-page agent can call these read-only tools instead of scraping the page.
// The API is experimental; browsers without it skip registration.
type ToolResult = { content: { type: 'text'; text: string }[] };
type AgentTool = {
  name: string;
  description: string;
  inputSchema: object;
  annotations: { readOnlyHint: true };
  execute(input: Record<string, unknown>): Promise<ToolResult>;
};
type ModelContext = { registerTool(tool: AgentTool): unknown };

async function readJson(path: string): Promise<ToolResult> {
  const response = await fetch(path, { headers: { Accept: 'application/json' } });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${text}`);
  return { content: [{ type: 'text', text }] };
}

export const portfolioAgentTools: AgentTool[] = [
  {
    name: 'search_qa_skills',
    description: 'Search Anna Ševelová’s QA skills catalogue. Returns matching skills with her own description of each.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text to find in skill names and descriptions, for example "playwright". Omit to list every skill.' },
        category: { type: 'string', enum: Object.keys(categories), description: 'Only return skills from this category.' }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true },
    execute({ query, category }) {
      const parameters = new URLSearchParams();
      if (typeof query === 'string' && query.trim()) parameters.set('q', query.trim());
      if (typeof category === 'string') parameters.set('category', category);
      const search = parameters.size ? `?${parameters}` : '';
      return readJson(`/api/portfolio/skills${search}`);
    }
  },
  {
    name: 'list_shortlist_starters',
    description: 'List Anna’s curated skill sets for common QA needs, such as a release or a CMS migration, with the skill ids in each.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: () => readJson('/api/portfolio/presets')
  }
];

export function registerAgentTools(tools: AgentTool[]): boolean {
  const context = (document as Document & { modelContext?: ModelContext }).modelContext
    ?? (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (typeof context?.registerTool !== 'function') return false;
  for (const tool of tools) {
    try {
      void Promise.resolve(context.registerTool(tool)).catch(() => {});
    } catch {
      // A failed registration must never break the page.
    }
  }
  return true;
}
