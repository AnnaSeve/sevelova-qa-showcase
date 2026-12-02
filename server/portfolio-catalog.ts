type PortfolioSkillRow = readonly [id: string, name: string, description?: string];
declare const portfolioCatalogue: Readonly<Record<string, readonly PortfolioSkillRow[]>>;
declare function unsupported(methods: string): Response;
declare function json(data: unknown, status?: number): Response;

const catalogueSkills = Object.entries(portfolioCatalogue).flatMap(([category, entries]) =>
  entries.map(([id, name, description]) => ({ id, name, description, category })));
const portfolioSkills = catalogueSkills.map(({ id, name }) => [id, name] as const);
const catalogueById = new Map(catalogueSkills.map((skill) => [skill.id, skill]));

const portfolioPresets = [
  {
    id: 'web-release',
    name: 'Getting ready for release',
    description: `I look at what's changed, what could have been affected and what absolutely needs to work before we go live. I investigate questionable behaviour, identify regressions and communicate any remaining risks so the team knows what they're releasing.`,
    skills: ['exploratory', 'regression', 'smoke', 'judgment', 'accessibility', 'releases']
  },
  {
    id: 'cms-migration',
    name: 'Surviving a CMS migration',
    description: `Having worked on several large-scale website migrations, I know there's considerably more to check than whether the new website looks like the old one. I investigate content integrity, CMS behaviour, integrations, redirects, accessibility and SEO. Ideally, neither users nor search engines should have any unpleasant surprises.`,
    skills: ['migrations', 'cms', 'seo', 'visual', 'integration', 'accessibility', 'test-strategy']
  },
  {
    id: 'test-automation',
    name: 'Building meaningful automation',
    description: `I start by figuring out what is actually worth automating. From there, I establish the test setup, build coverage around important functionality and integrate the tests into the development process. I want tests that the team can rely on, maintain and understand, rather than impressive numbers in a test report.`,
    skills: ['playwright', 'typescript', 'framework', 'ci', 'coverage', 'maintenance', 'scenarios']
  },
  {
    id: 'autonomous-qa',
    name: 'Taking ownership of QA',
    description: `I'm accustomed to being the person responsible for QA on a project, rather than receiving a prepared list of things to test. I establish the testing approach, identify risks, set priorities and communicate with the team. I'm comfortable working independently, including figuring out what we should be doing differently.`,
    skills: ['ownership', 'test-strategy', 'judgment', 'independence', 'coordination', 'process', 'proactive']
  },
  {
    id: 'head-to-toe-testing',
    name: 'Head-to-toe testing',
    description: `I like getting involved before there's even anything to test. From reviewing requirements and designs to investigating APIs, integrations and actual user behaviour, I follow the product throughout development. A feature working in isolation doesn't necessarily mean it works as part of the whole system.`,
    skills: ['requirements', 'exploratory', 'functional', 'e2e', 'api', 'integration', 'systems', 'releases']
  },
  {
    id: 'technical-investigation',
    name: "Something isn't quite right.",
    description: `Probably one of my favourite kinds of assignments. I investigate unexpected behaviour, follow requests and responses, examine data and try to narrow down where things go wrong. Finding a bug is satisfying, but understanding why it happens is often considerably more interesting.`,
    skills: ['investigation', 'api', 'devtools', 'critical', 'bug-reporting']
  },
  {
    id: 'beyond-functional',
    name: 'Beyond functional.',
    description: `A website can be perfectly functional and still be inaccessible, difficult to use or practically invisible to search engines. I look at these less obvious aspects of quality, combining automated audits with manual investigation and translating the findings into practical development tasks.`,
    skills: ['accessibility', 'seo', 'responsive', 'visual', 'axe', 'sitebulb', 'performance', 'user']
  }
];

function getPortfolioCatalogue(request: Request): Response {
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
