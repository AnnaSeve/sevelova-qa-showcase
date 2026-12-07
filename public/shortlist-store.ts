const mergedSkills = new Map([
  ['postman', 'api'], ['backstop', 'visual'], ['browserstack', 'browser'],
  ['prioritisation', 'judgment'], ['axe', 'accessibility'], ['sitebulb', 'seo'],
  ['analytical', 'critical'], ['assumptions', 'critical'], ['integrity', 'critical'],
  ['rest', 'api'], ['strapi', 'cms'], ['curiosity', 'investigation'],
  ['professional-curiosity', 'investigation'], ['scepticism', 'happy-path'], ['questions', 'happy-path'],
  ['business', 'user'], ['client', 'proactive'], ['feedback', 'proactive'],
  ['fluent-developer', 'proactive'], ['versatility', 'adaptability']
]);
export const currentSkillId = (id: string) => mergedSkills.get(id) ?? id;

export const shortlistKey = 'anna.shortlist.v1';
type StoredShortlist = { quantities: Map<string, number>; bundles: Map<string, string[]>; hadItems: boolean };

export function readSelection(validIds: ReadonlySet<string>): StoredShortlist | undefined {
  const quantities = new Map<string, number>();
  const bundles = new Map<string, string[]>();
  let hadItems = false;
  try {
    const record: unknown = JSON.parse(localStorage.getItem(shortlistKey) ?? 'null');
    if (Array.isArray(record)) {
      for (const id of record) {
        if (typeof id === 'string' && validIds.has(currentSkillId(id))) quantities.set(currentSkillId(id), 1);
      }
      return { quantities, bundles, hadItems: quantities.size > 0 };
    }
    const value = record as { quantities?: Record<string, unknown>; bundles?: Record<string, unknown>; hadItems?: unknown } | null;
    for (const [storedId, quantity] of Object.entries(value?.quantities ?? {})) {
      const id = currentSkillId(storedId);
      if (validIds.has(id) && typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= 5) {
        quantities.set(id, Math.max(quantity, quantities.get(id) ?? 1));
      }
    }
    for (const [id, skills] of Object.entries(value?.bundles ?? {})) {
      if (Array.isArray(skills) && skills.length && skills.every((skill) => typeof skill === 'string' && quantities.has(currentSkillId(skill)))) {
        bundles.set(id, [...new Set<string>(skills.map(currentSkillId))]);
      }
    }
    hadItems = value?.hadItems === true || quantities.size > 0;
  } catch {
    return undefined;
  }
  return { quantities, bundles, hadItems };
}

/** Returns false when the browser refused to store it (full or blocked storage). */
export function saveStoredSelection({ quantities, bundles, hadItems }: StoredShortlist): boolean {
  try {
    localStorage.setItem(shortlistKey, JSON.stringify({
      quantities: Object.fromEntries(quantities),
      bundles: Object.fromEntries(bundles),
      hadItems
    }));
    return true;
  } catch {
    // The shortlist remains usable for the current page.
    return false;
  }
}

export function withShortlistLock<T>(update: () => T): Promise<T> {
  return navigator.locks ? navigator.locks.request(shortlistKey, update) : Promise.resolve(update());
}
