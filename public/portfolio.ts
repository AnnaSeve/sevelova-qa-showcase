const categories = { testing: 'Testing & quality assurance', automation: 'Automation & technical skills',
  strategy: 'Strategy & analytical skills', tools: 'Tools & platforms', working: 'Ways of working' };

type Category = keyof typeof categories;
type SkillRow = readonly [id: string, name: string, description?: string];
type Skill = { id: string; type: Category; name: string; description?: string };
type ContactFields = { name: string; email: string; message: string };

declare const catalog: Record<Category, readonly SkillRow[]>;

const items: Skill[] = (Object.keys(categories) as Category[]).flatMap((type) =>
  catalog[type].map(([id, name, description]) => ({ id, type, name, description })));
const mergedSkills = new Map([
  ['analytical', 'critical'], ['assumptions', 'critical'], ['integrity', 'critical'],
  ['professional-curiosity', 'curiosity'], ['scepticism', 'happy-path'], ['questions', 'happy-path'],
  ['business', 'user'], ['client', 'proactive'], ['feedback', 'proactive'],
  ['fluent-developer', 'proactive'], ['versatility', 'adaptability']
]);
const currentSkillId = (id: string) => mergedSkills.get(id) ?? id;

function requiredElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing portfolio element: ${id}`);
  return element as T;
}

// Home: draw the happy path when it scrolls into view, once.
const trail = document.querySelector<HTMLElement>('.trail');
if (trail && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  trail.classList.add('is-armed');
  const trailObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    trail.classList.add('is-visible');
    trailObserver.disconnect();
  }, { threshold: 0.6, rootMargin: '0px 0px -10% 0px' });
  trailObserver.observe(trail);
}

const copyrightYear = requiredElement<HTMLTimeElement>('copyright-year');
const year = String(new Date().getFullYear());
copyrightYear.dateTime = year;
copyrightYear.textContent = year;

const navigation = requiredElement('portfolio-nav');
const menuToggle = requiredElement<HTMLButtonElement>('portfolio-menu-toggle');
const menu = requiredElement<HTMLDialogElement>('portfolio-menu');
const mobileNavigation = matchMedia('(width < 770px)');

function syncNavigation() {
  if (mobileNavigation.matches) {
    const navigationHadFocus = navigation.contains(document.activeElement);
    menu.append(navigation);
    menuToggle.hidden = false;
    if (navigationHadFocus) menuToggle.focus();
    return;
  }
  const menuHadFocus = menu.open || document.activeElement === menuToggle;
  menu.close();
  menuToggle.hidden = true;
  requiredElement('open-cart').before(navigation);
  if (menuHadFocus) navigation.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
}

menuToggle.addEventListener('click', () => {
  menu.showModal();
  menuToggle.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('close', () => {
  if (!menu.open) menuToggle.setAttribute('aria-expanded', 'false');
});
function isMenuBackdrop(event: PointerEvent | MouseEvent) {
  if (event.target !== menu) return false;
  const { left, right, top, bottom } = menu.getBoundingClientRect();
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
}
let startedOnBackdrop = false;
menu.addEventListener('pointerdown', (event) => {
  startedOnBackdrop = isMenuBackdrop(event);
});
menu.addEventListener('click', (event) => {
  if (startedOnBackdrop && isMenuBackdrop(event)) menu.close();
  startedOnBackdrop = false;
});
navigation.addEventListener('click', (event) => {
  if (menu.open && event.target instanceof Element && event.target.closest('a')) menu.close();
});
mobileNavigation.addEventListener('change', syncNavigation);
syncNavigation();

const key = 'anna.shortlist.v1';
const cards = document.getElementById('skills');
const dialog = requiredElement<HTMLDialogElement>('shortlist');
const heading = requiredElement('cart-title');
const filters = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
const contact = requiredElement<HTMLFormElement>('contact-form');
const draft = requiredElement('draft');
const contactStatus = requiredElement('contact-status');
let requestId: string | undefined;
const skillSearch = document.querySelector<HTMLInputElement>('#skill-search');
let filter = 'all';
type StoredShortlist = { quantities: Map<string, number>; bundles: Map<string, string[]>; hadItems: boolean };
const stored = readSelection();
const selected = stored.quantities;
const appliedBundles = stored.bundles;
let hadItems = stored.hadItems;
const toast = requiredElement('shortlist-toast');
const supportsPopover = typeof toast.showPopover === 'function';
let toastTimer: number | undefined;
let previousContext = cartContext();
type ShortlistPreset = { id: string; name: string; description: string; skills: string[] };
const presetPanel = document.getElementById('role-presets');
const skillsById = new Map(items.map((item) => [item.id, item]));
let activePreset: ShortlistPreset | undefined;

function readSelection(): StoredShortlist {
  const quantities = new Map<string, number>();
  const bundles = new Map<string, string[]>();
  let hadItems = false;
  const validIds = new Set(items.map((item) => item.id));
  try {
    const record = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(record)) {
      for (const id of record) {
        if (typeof id === 'string' && validIds.has(currentSkillId(id))) quantities.set(currentSkillId(id), 1);
      }
      return { quantities, bundles, hadItems: quantities.size > 0 };
    }
    for (const [storedId, quantity] of Object.entries(record?.quantities ?? {})) {
      const id = currentSkillId(storedId);
      if (validIds.has(id) && typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= 5) {
        quantities.set(id, Math.max(quantity, quantities.get(id) ?? 1));
      }
    }
    for (const [id, skills] of Object.entries(record?.bundles ?? {})) {
      if (Array.isArray(skills) && skills.length && skills.every((skill) => typeof skill === 'string' && quantities.has(currentSkillId(skill)))) {
        bundles.set(id, [...new Set<string>(skills.map(currentSkillId))]);
      }
    }
    hadItems = record?.hadItems === true || quantities.size > 0;
  } catch {
    // An unavailable or invalid storage value starts with an empty shortlist.
  }
  return { quantities, bundles, hadItems };
}

function persistSelection() {
  requestId = undefined;
  hadItems ||= selected.size > 0;
  for (const [id, skills] of appliedBundles) {
    if (!skills.every((skill) => selected.has(skill))) appliedBundles.delete(id);
  }
  try {
    localStorage.setItem(key, JSON.stringify({
      quantities: Object.fromEntries(selected),
      bundles: Object.fromEntries(appliedBundles),
      hadItems
    }));
  } catch {
    // The shortlist remains usable for the current page.
  }
}

function saveSelection(message: string) {
  persistSelection();
  updateCards();
  renderCart();
  renderPreset();
  showShortlistToast(message, changedContext());
}

const restartAnimation = (element: Element, className: string, duration: number) => {
  element.classList.remove(className);
  void (element as HTMLElement).offsetWidth;
  element.classList.add(className);
  window.setTimeout(() => element.classList.remove(className), duration);
};

// Visual reaction to an addition: the badge bumps and the logo dot flashes a check.
function celebrateAddition() {
  restartAnimation(requiredElement('cart-count'), 'is-bumping', 400);
  const logo = document.querySelector('.site-top .wordmark');
  if (logo) restartAnimation(logo, 'is-flashing', 900);
}

function updateSelection(item: Skill) {
  const adding = !selected.has(item.id);
  if (adding) selected.set(item.id, 1);
  else selected.delete(item.id);
  saveSelection(`${item.name} ${adding ? 'added to' : 'removed from'} your shortlist.`);
  if (adding) {
    const view = cardViews.get(`skill-${item.id}`);
    if (view) restartAnimation(view.button, 'just-added', 600);
    celebrateAddition();
  }
}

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
    button.addEventListener('click', () => updateSelection(item));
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

    const isSelected = selected.has(item.id);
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

const shortlistedItems = () => items.filter((item) => selected.has(item.id));

function cartContext(): string {
  if (!selected.size) return hadItems ? "Regression complete. We're back to the initial state." : '';
  if (selected.size === items.length) return 'Ah, the Swiss Army Knife edition. Good choice.';
  if ([...selected.values()].every((quantity) => quantity === 5)) {
    return 'I appreciate your enthusiasm. There is still only one of me, though.';
  }
  if (selected.size === 1 && selected.has('humour')) return 'An unconventional recruitment strategy, but I respect it.';
  if (appliedBundles.size > 1) return 'A rather comprehensive QA configuration.';
  if (selected.has('exploratory') && ['playwright', 'cypress', 'framework', 'automation-migration', 'ai-automation'].some((id) => selected.has(id))) {
    return 'Machines and humans working together. As they should.';
  }
  if (selected.has('accessibility') && selected.has('seo')) return 'Making the web a slightly better place.';
  if (selected.size >= 12) return 'Ambitious. I like it.';
  return '';
}

function changedContext(): string {
  const context = cartContext();
  const changed = context !== previousContext;
  previousContext = context;
  return changed ? context : '';
}

function hideShortlistToast() {
  window.clearTimeout(toastTimer);
  if (supportsPopover && toast.matches(':popover-open')) toast.hidePopover();
}

function showShortlistToast(message: string, context = '', announcement = message) {
  const parent = dialog.open ? dialog : document.body;
  if (toast.parentElement !== parent) {
    hideShortlistToast();
    parent.append(toast);
  }
  requiredElement('toast-message').textContent = message;
  const extra = requiredElement('toast-context');
  extra.textContent = context;
  extra.hidden = !context;

  const liveRegion = requiredElement(dialog.open ? 'quantity-status' : 'cart-status');
  liveRegion.textContent = context ? `${announcement} ${context}` : announcement;
  if (supportsPopover && !toast.matches(':popover-open')) toast.showPopover();
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hideShortlistToast, 5000);
}

function quantityControl(item: Skill): HTMLElement {
  const group = document.createElement('div');
  group.className = 'quantity-control';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', `Quantity for ${item.name}`);
  const value = document.createElement('span');
  const decrease = document.createElement('button');
  const increase = document.createElement('button');
  for (const [button, delta, symbol, label] of [
    [decrease, -1, '−', 'Decrease'], [increase, 1, '+', 'Increase']
  ] as const) {
    button.type = 'button';
    button.className = 'outline';
    button.textContent = symbol;
    button.setAttribute('aria-label', `${label} quantity for ${item.name}`);
    button.addEventListener('click', () => {
      const next = (selected.get(item.id) ?? 1) + delta;
      if (next < 1 || next > 5 || !selected.has(item.id)) return;
      selected.set(item.id, next);
      persistSelection();
      update();
      const amount = `${item.name}, quantity ${next}.`;
      const joke = quantityMessage(item.id, next);
      showShortlistToast(joke || amount, changedContext(), joke ? `${amount} ${joke}` : amount);
    });
  }
  function update() {
    const quantity = selected.get(item.id) ?? 1;
    value.textContent = String(quantity);
    decrease.setAttribute('aria-disabled', String(quantity === 1));
    increase.setAttribute('aria-disabled', String(quantity === 5));
  }
  group.append(decrease, value, increase);
  update();
  return group;
}

const cartItems = requiredElement('cart-items');

function renderCart() {
  requiredElement('cart-count').textContent = String(selected.size);
  for (const receipt of document.querySelectorAll('[data-receipt-count]')) receipt.textContent = String(selected.size);
  requiredElement('empty-cart').hidden = selected.size > 0;
  requiredElement('quantity-note').hidden = selected.size === 0;
  requiredElement('clear-shortlist').hidden = selected.size === 0;
  requiredElement('checkout').textContent = selected.size ? 'Checkout' : 'Contact Anna';
  cartItems.replaceChildren(...shortlistedItems().map((item, index) => {
    const row = document.createElement('li');
    const top = document.createElement('div');
    top.className = 'cart-row';
    const actions = document.createElement('div');
    actions.className = 'cart-row-actions';
    const name = document.createElement('span');
    name.textContent = item.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'outline';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${item.name}`);
    remove.addEventListener('click', () => {
      updateSelection(item);
      const buttons = cartItems.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove "]');
      (buttons[Math.min(index, buttons.length - 1)] ?? requiredElement('checkout')).focus();
    });
    actions.append(quantityControl(item), remove);
    top.append(name, actions);
    row.append(top);
    return row;
  }));
}

requiredElement('clear-shortlist').addEventListener('click', () => {
  selected.clear();
  saveSelection('Shortlist cleared.');
  requiredElement('checkout').focus();
});

function renderPreset() {
  if (!activePreset) return;

  requiredElement('preset-preview').hidden = false;
  requiredElement('preset-name').textContent = activePreset.name;
  requiredElement('preset-description').textContent = activePreset.description;
  requiredElement('preset-skills').replaceChildren(...activePreset.skills.map((id) => {
    const row = document.createElement('li');
    row.textContent = skillsById.get(id)?.name ?? '';
    return row;
  }));
  const addButton = requiredElement<HTMLButtonElement>('add-preset');
  const complete = activePreset.skills.every((id) => selected.has(id));
  addButton.setAttribute('aria-disabled', String(complete));
  addButton.textContent = complete ? 'Skill set already on shortlist' : 'Add this skill set';
}

async function loadPresets() {
  const status = requiredElement('presets-status');
  const retry = requiredElement<HTMLButtonElement>('retry-presets');
  const options = requiredElement('preset-options');
  const retrying = document.activeElement === retry;
  retry.hidden = true;
  status.textContent = 'Loading shortlist starters…';
  try {
    const response = await fetch('/api/portfolio/presets');
    if (!response.ok) throw new Error('Shortlist starters unavailable');
    const presets: unknown = await response.json();
    if (!Array.isArray(presets) || !presets.length || !presets.every(isShortlistPreset)) {
      throw new Error('Invalid shortlist starters');
    }
    options.replaceChildren(...presets.map((preset) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'outline';
      button.textContent = preset.name;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        activePreset = preset;
        for (const option of options.querySelectorAll('button')) {
          option.setAttribute('aria-pressed', String(option === button));
        }
        renderPreset();
      });
      return button;
    }));
    options.hidden = false;
    status.textContent = '';
    if (retrying) options.querySelector('button')?.focus();
  } catch {
    status.textContent = 'Shortlist starters couldn’t load. You can still choose skills below.';
    retry.hidden = false;
    if (retrying) retry.focus();
  }
}

function isShortlistPreset(value: unknown): value is ShortlistPreset {
  if (!value || typeof value !== 'object') return false;
  const { id, name, description, skills } = value as Partial<ShortlistPreset>;
  return typeof id === 'string' && typeof name === 'string' && typeof description === 'string' &&
    Array.isArray(skills) && skills.length > 0 && skills.every((skill) => skillsById.has(skill));
}

if (presetPanel) {
  requiredElement('retry-presets').addEventListener('click', loadPresets);
  requiredElement('add-preset').addEventListener('click', () => {
    if (!activePreset) return;
    const missing = activePreset.skills.filter((id) => !selected.has(id) && skillsById.has(id));
    if (!missing.length) return;
    for (const id of missing) selected.set(id, 1);
    appliedBundles.set(activePreset.id, activePreset.skills);
    saveSelection(`${missing.length} ${missing.length === 1 ? 'skill' : 'skills'} added to your shortlist.`);
    celebrateAddition();
  });
  loadPresets();
}

function showCheckout(active: boolean) {
  hideShortlistToast();
  heading.textContent = active ? 'Let’s talk.' : 'Your shortlist';
  requiredElement('cart-view').hidden = active;
  requiredElement('checkout-view').hidden = !active;
  draft.hidden = true;
  contactStatus.textContent = '';
  contact.hidden = false;
  requiredElement('order-summary').hidden = false;
  requiredElement('inquiry-confirmation').hidden = true;
  if (active) {
    requiredElement('checkout-count').textContent = String(selected.size);
    const selection = requiredElement<HTMLDetailsElement>('checkout-selection');
    selection.hidden = selected.size === 0;
    selection.open = false;
    requiredElement('checkout-summary').replaceChildren(...shortlistedItems().map((item) => {
      const entry = document.createElement('li');
      entry.textContent = `${item.name} ×${selected.get(item.id)}`;
      return entry;
    }));
  }
  heading.focus();
}

requiredElement('open-cart').addEventListener('click', () => {
  showCheckout(false);
  dialog.showModal();
  const context = cartContext();
  if (context) showShortlistToast(context);
});
dialog.addEventListener('close', hideShortlistToast);
requiredElement('checkout').addEventListener('click', () => showCheckout(true));
requiredElement('back-to-cart').addEventListener('click', () => showCheckout(false));
contact.addEventListener('input', () => {
  requestId = undefined;
  draft.hidden = true;
  contactStatus.textContent = '';
});

type ShortlistedSkill = Skill & { quantity: number };

function prepareEmailDraft({ name, email, message, shortlist }: ContactFields & { shortlist: ShortlistedSkill[] }) {
  const body = [
    'Hi Anna,',
    '',
    'I explored your QA portfolio and would like to talk about:',
    ...(shortlist.length ? shortlist.map((item) => `- ${item.name} (interest: ${item.quantity}/5)`) : ['No competencies selected.']),
    '',
    message.trim(),
    '',
    `From: ${name.trim()} <${email.trim()}>`
  ].join('\r\n');
  requiredElement<HTMLAnchorElement>('email-draft').href = 'mailto:sevelova.an@gmail.com?subject=' + encodeURIComponent('QA portfolio shortlist') +
    '&body=' + encodeURIComponent(body);
  draft.hidden = false;
}

let submittingInquiry = false;
dialog.addEventListener('cancel', (event) => {
  if (submittingInquiry) event.preventDefault();
});

contact.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = contact.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!submit || submit.disabled) return;
  const fields = new FormData(contact);
  const name = String(fields.get('name') ?? '');
  const email = String(fields.get('email') ?? '');
  const message = String(fields.get('message') ?? '');
  const shortlist = shortlistedItems().map((item) => ({ ...item, quantity: selected.get(item.id) ?? 1 }));
  const id = requestId ??= crypto.randomUUID();
  submittingInquiry = true;
  const navigation = [requiredElement<HTMLButtonElement>('back-to-cart'),
    dialog.querySelector<HTMLButtonElement>('.close-form button')];
  const fieldsToLock = contact.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  submit.disabled = true;
  for (const button of navigation) if (button) button.disabled = true;
  for (const field of fieldsToLock) field.readOnly = true;
  draft.hidden = true;
  contactStatus.textContent = 'Sending…';

  try {
    const response = await fetch('/api/portfolio/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        id, name, email, message,
        skills: shortlist.map((item) => item.id),
        quantities: Object.fromEntries(shortlist.map((item) => [item.id, item.quantity]))
      })
    });
    if (response.status === 422) {
      contactStatus.textContent = 'Check your name, email, and shortlist, then try again.';
      return;
    }
    if (response.status === 429) {
      contactStatus.textContent = 'The form has reached its sending limit. Try again later or open an email draft.';
      prepareEmailDraft({ name, email, message, shortlist });
      return;
    }
    if (response.status !== 202) throw new Error('Email unavailable');
    contact.reset();
    requestId = undefined;
    contactStatus.textContent = '';
    contact.hidden = true;
    requiredElement('order-summary').hidden = true;
    requiredElement('inquiry-confirmation').hidden = false;
    requiredElement('inquiry-title').focus();
  } catch {
    contactStatus.textContent = 'Direct sending is unavailable. You can open a draft in your email app.';
    prepareEmailDraft({ name, email, message, shortlist });
  } finally {
    submittingInquiry = false;
    submit.disabled = false;
    for (const button of navigation) if (button) button.disabled = false;
    for (const field of fieldsToLock) field.readOnly = false;
  }
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  const restored = readSelection();
  selected.clear();
  for (const [id, quantity] of restored.quantities) selected.set(id, quantity);
  appliedBundles.clear();
  for (const [id, skills] of restored.bundles) appliedBundles.set(id, skills);
  hadItems = restored.hadItems;
  previousContext = cartContext();
  updateCards();
  renderCart();
  renderPreset();
  if (dialog.open) showCheckout(false);
});

if (location.pathname === '/') {
  const destinations = new Map([['#trips', '/trailhead#trips'], ['#shelf', '/skills'], ['#work', '/experience']]);
  const destination = destinations.get(location.hash);
  if (destination) location.replace(destination);
}
updateCards();
renderCart();

function openLinkedContent() {
  const id = location.hash.slice(1);
  const view = id.startsWith('skill-') ? cardViews.get(`skill-${currentSkillId(id.slice(6))}`) : undefined;
  if (view && skillSearch) {
    skillSearch.value = '';
    selectCategory(view.item.type);
    view.card.focus();
    return;
  }
  const target = document.getElementById(id);
  if (target instanceof HTMLDetailsElement && target.matches('.work-project, [data-spec]')) {
    target.open = true;
    target.querySelector('summary')?.focus();
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-spec]')) {
  button.addEventListener('click', async () => {
    const code = button.closest('[data-spec]')?.querySelector('code');
    if (!code) return;
    const status = requiredElement('test-copy-status');
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      button.textContent = 'Copied';
      status.textContent = 'Test code copied to the clipboard.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = 'Code selected';
      status.textContent = 'Clipboard unavailable. The test code is selected for manual copying.';
    }
  });
}

window.addEventListener('load', () => requestAnimationFrame(openLinkedContent), { once: true });
window.addEventListener('hashchange', openLinkedContent);
