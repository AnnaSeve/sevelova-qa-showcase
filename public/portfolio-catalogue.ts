import rawCatalogue from '../server/portfolio-skills.json';

export const categories = { testing: 'Testing & quality assurance', automation: 'Automation & technical skills',
  strategy: 'Strategy & analytical skills', tools: 'Tools & platforms', working: 'Ways of working' };

type Category = keyof typeof categories;
type SkillRow = readonly [id: string, name: string, description?: string];
export type Skill = { id: string; type: Category; name: string; description?: string };

const catalog = rawCatalogue as unknown as Record<Category, readonly SkillRow[]>;

export const items: Skill[] = (Object.keys(categories) as Category[]).flatMap((type) =>
  catalog[type].map(([id, name, description]) => ({ id, type, name, description })));
const mergedSkills = new Map([
  ['analytical', 'critical'], ['assumptions', 'critical'], ['integrity', 'critical'],
  ['professional-curiosity', 'curiosity'], ['scepticism', 'happy-path'], ['questions', 'happy-path'],
  ['business', 'user'], ['client', 'proactive'], ['feedback', 'proactive'],
  ['fluent-developer', 'proactive'], ['versatility', 'adaptability']
]);
export const currentSkillId = (id: string) => mergedSkills.get(id) ?? id;

