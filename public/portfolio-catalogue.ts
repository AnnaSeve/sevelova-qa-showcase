import rawCatalogue from '../server/portfolio-skills.json';
import categoryNames from '../server/portfolio-categories.json';

// Category names are shared with the build, which lists the catalogue in the Markdown Skills page.
export const categories = categoryNames;

type Category = keyof typeof categories;
type SkillRow = readonly [id: string, name: string, description?: string];
export type Skill = { id: string; type: Category; name: string; description?: string };

const catalog = rawCatalogue as unknown as Record<Category, readonly SkillRow[]>;

export const items: Skill[] = (Object.keys(categories) as Category[]).flatMap((type) =>
  catalog[type].map(([id, name, description]) => ({ id, type, name, description })));
