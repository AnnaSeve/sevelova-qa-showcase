import { categories } from './portfolio-catalogue.js';
import { jsonToolResult, type AgentTool } from './webmcp.js';

// Read-only WebMCP tools for the portfolio pages. They return the same JSON as the public APIs.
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
      return jsonToolResult(`/api/portfolio/skills${search}`);
    }
  },
  {
    name: 'list_shortlist_starters',
    description: 'List Anna’s curated skill sets for common QA needs, such as a release or a CMS migration, with the skill ids in each.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: () => jsonToolResult('/api/portfolio/presets')
  }
];
