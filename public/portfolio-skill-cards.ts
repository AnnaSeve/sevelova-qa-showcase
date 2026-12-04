import { currentSkillId } from './shortlist-store.js';
import { categories, items, type Skill } from './portfolio-catalogue.js';
import { requiredElement } from './portfolio-dom.js';

export function mountSkillCards(isShortlisted: (id: string) => boolean, onToggle: (item: Skill, add: boolean) => void) {
  const cards = document.getElementById('skills');
  const skillSearch = document.querySelector<HTMLInputElement>('#skill-search');
  const filters = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  let filter = 'all';

  type CardView = { item: Skill; card: HTMLElement; button: HTMLButtonElement; label: HTMLSpanElement; status: HTMLSpanElement; searchText: string };
  const cardViews = new Map<string, CardView>();
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function tickIcon(): SVGSVGElement {
    const icon = document.createElementNS(svgNamespace, 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('aria-hidden', 'true');
    icon.classList.add('tick');
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', 'M3 8.5l3.2 3.2L13 4.5');
    icon.append(path);
    return icon;
  }

  if (cards && skillSearch) {
    items.forEach((item, index) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.id = `skill-${item.id}`;
      card.tabIndex = -1;
      const meta = document.createElement('div');
      meta.className = 'card-meta';
      const skillId = document.createElement('span');
      skillId.className = 'skill-id';
      skillId.setAttribute('aria-hidden', 'true');
      skillId.textContent = `QA-${String(index + 1).padStart(3, '0')}`;
      const category = document.createElement('button');
      category.type = 'button';
      category.className = 'category';
      category.textContent = categories[item.type];
      category.addEventListener('click', () => {
        skillSearch.value = '';
        selectCategory(item.type)?.focus();
      });
      const title = document.createElement('h3');
      title.textContent = item.name;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      const label = document.createElement('span');
      button.append(tickIcon(), label);
      button.addEventListener('click', () => onToggle(item, !isShortlisted(item.id)));
      const status = document.createElement('span');
      status.className = 'card-status';
      status.setAttribute('aria-hidden', 'true');
      const foot = document.createElement('div');
      foot.className = 'card-foot';
      foot.append(button, status);
      const searchText = [item.name, item.description].filter(Boolean).join(' ').toLowerCase();
      cardViews.set(card.id, { item, card, button, label, status, searchText });
      meta.append(skillId, category);
      card.append(meta, title);
      if (item.description) {
        const description = document.createElement('p');
        description.textContent = item.description;
        card.append(description);
      }
      card.append(foot);
      cards.append(card);
    });
  }

  function updateCards() {
    if (!skillSearch) return;
    const query = skillSearch.value.trim().toLowerCase();
    let count = 0;
    for (const { item, card, button, label, status, searchText } of cardViews.values()) {
      card.hidden = (filter !== 'all' && item.type !== filter) || !searchText.includes(query);
      if (!card.hidden) count += 1;

      const isSelected = isShortlisted(item.id);
      const action = isSelected ? 'Remove from shortlist' : 'Add to shortlist';
      button.classList.toggle('is-shortlisted', isSelected);
      label.textContent = action;
      button.setAttribute('aria-label', `${action}: ${item.name}`);
      status.textContent = isSelected ? '✓ in shortlist' : 'not in shortlist';
      status.classList.toggle('is-in', isSelected);
    }
    requiredElement('skill-count').textContent = count ? `${count} matching ${count === 1 ? 'skill' : 'skills'}` : 'No matching skills.';
    requiredElement('reset-skills').hidden = count > 0;
    requiredElement('skills-empty').hidden = count > 0;
    const shownQuery = skillSearch.value.trim();
    requiredElement('skills-empty-text').textContent = shownQuery
      ? `Geralt searched every card. Nothing matches “${shownQuery}”. Try “Playwright” or “accessibility”.`
      : 'Geralt searched every card. Try “Playwright” or “accessibility”.';
  }

  skillSearch?.addEventListener('input', updateCards);
  document.getElementById('reset-skills')?.addEventListener('click', () => {
    if (!skillSearch) return;
    skillSearch.value = '';
    selectCategory('all');
    skillSearch.focus();
  });

  function selectCategory(category: string | undefined) {
    if (!category) return;
    const active = filters.find((button) => button.dataset.filter === category);
    if (!active) return;
    filter = category;
    for (const button of filters) button.setAttribute('aria-pressed', String(button === active));
    updateCards();
    return active;
  }

  for (const button of filters) {
    button.addEventListener('click', () => selectCategory(button.dataset.filter));
  }

  return {
    render: updateCards,
    getButton(id: string) { return cardViews.get(`skill-${id}`)?.button; },
    openLinkedSkill(hash: string) {
      const view = hash.startsWith('skill-') ? cardViews.get(`skill-${currentSkillId(hash.slice(6))}`) : undefined;
      if (!view || !skillSearch) return false;
      skillSearch.value = '';
      selectCategory(view.item.type);
      view.card.focus();
      return true;
    }
  };
}
