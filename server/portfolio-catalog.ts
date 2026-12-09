import portfolioCatalogue from './portfolio-skills.json';
// Presets live in JSON so the build can also list them in the Markdown version of the Skills page.
import portfolioPresets from './portfolio-presets.json';
import { json, unsupported } from './http.js';

const catalogueSkills = Object.entries(portfolioCatalogue).flatMap(([category, entries]) =>
  entries.map(([id, name, description]) => ({ id, name, description, category })));
export const portfolioSkills = catalogueSkills.map(({ id, name }) => [id, name] as const);
const catalogueById = new Map(catalogueSkills.map((skill) => [skill.id, skill]));

export function getPortfolioCatalogue(request: Request): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') return unsupported('GET, HEAD');
  const url = new URL(request.url);

  if (url.pathname === '/api/portfolio/presets') return json(portfolioPresets);
  if (url.pathname === '/api/portfolio/skills') {
    const category = url.searchParams.get('category');
    if (category && !Object.hasOwn(portfolioCatalogue, category)) return json({ error: 'invalid_category' }, 400);
    const query = url.searchParams.get('q')?.trim().toLowerCase() ?? '';
    return json(catalogueSkills.filter((skill) =>
      (!category || skill.category === category) &&
      [skill.name, skill.description].some((value) => value?.toLowerCase().includes(query))
    ));
  }

  const id = /^\/api\/portfolio\/skills\/([a-z0-9-]+)$/.exec(url.pathname)?.[1];
  const skill = id && catalogueById.get(id);
  return skill ? json(skill) : json({ error: 'not_found' }, 404);
}
