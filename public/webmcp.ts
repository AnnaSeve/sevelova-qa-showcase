// WebMCP: browsers with an in-page agent can call a page's tools instead of scraping it.
// The API is experimental, so it's feature-detected and a failed registration never breaks the page.
// The portfolio bundles this module; Trailhead's app.js imports the built /webmcp.js.

export type ToolResult = { content: { type: 'text'; text: string }[] };
export type AgentTool = {
  name: string;
  description: string;
  inputSchema: object;
  annotations: { readOnlyHint: true };
  execute(input: Record<string, unknown>): Promise<ToolResult>;
};
type ModelContext = { registerTool(tool: AgentTool): unknown };

/** Fetches a same-origin JSON API and returns its body as the tool's text result. */
export async function jsonToolResult(path: string): Promise<ToolResult> {
  const response = await fetch(path, { headers: { Accept: 'application/json' } });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${text}`);
  return { content: [{ type: 'text', text }] };
}

/** Registers the tools if the browser supports WebMCP. Returns whether it does. */
export function registerAgentTools(tools: AgentTool[]): boolean {
  // Newer builds expose document.modelContext; older Chrome builds used navigator.modelContext.
  const context = (document as Document & { modelContext?: ModelContext }).modelContext
    ?? (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (typeof context?.registerTool !== 'function') return false;
  for (const tool of tools) {
    try {
      void Promise.resolve(context.registerTool(tool)).catch(() => {});
    } catch {
      // The page works the same without its agent tools.
    }
  }
  return true;
}
