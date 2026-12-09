import { mountSkillCards } from './portfolio-skill-cards.js';
import { mountCheckout } from './portfolio-checkout.js';
import { requiredElement } from './portfolio-dom.js';
import { items, type Skill } from './portfolio-catalogue.js';
import { quantityMessage } from './shortlist-humour.js';
import { portfolioAgentTools } from './portfolio-agent-tools.js';
import { registerAgentTools } from './webmcp.js';
import { readSelection, saveStoredSelection, shortlistKey, withShortlistLock } from './shortlist-store.js';

registerAgentTools(portfolioAgentTools);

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

const dialog = requiredElement<HTMLDialogElement>('shortlist');
const validSkillIds = new Set(items.map(({ id }) => id));
// When saving fails, the copy in storage is stale. Reading it back would undo the visitor's last change.
let storageInSync = true;

const stored = readSelection(validSkillIds) ?? { quantities: new Map<string, number>(), bundles: new Map<string, string[]>(), hadItems: false };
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

function persistSelection() {
  checkout.invalidateSelection();
  hadItems ||= selected.size > 0;
  for (const [id, skills] of appliedBundles) {
    if (!skills.every((skill) => selected.has(skill))) appliedBundles.delete(id);
  }
  storageInSync = saveStoredSelection({ quantities: selected, bundles: appliedBundles, hadItems });
}

function saveSelection(message: string) {
  persistSelection();
  skillCards.render();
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

async function updateSelection(item: Skill, adding: boolean) {
  await withShortlistLock(() => {
    syncStoredSelection();
    if (adding) selected.set(item.id, selected.get(item.id) ?? 1);
    else selected.delete(item.id);
    saveSelection(`${item.name} ${adding ? 'added to' : 'removed from'} your shortlist.`);
    if (adding) {
      const button = skillCards.getButton(item.id);
      if (button) restartAnimation(button, 'just-added', 600);
      celebrateAddition();
    }
  });
}

const skillCards = mountSkillCards((id) => selected.has(id), updateSelection);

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
    button.addEventListener('click', () => withShortlistLock(() => {
      syncStoredSelection();
      const next = (selected.get(item.id) ?? 1) + delta;
      if (next < 1 || next > 5 || !selected.has(item.id)) return;
      selected.set(item.id, next);
      persistSelection();
      update();
      const amount = `${item.name}, quantity ${next}.`;
      const joke = quantityMessage(item.id, next);
      showShortlistToast(joke || amount, changedContext(), joke ? `${amount} ${joke}` : amount);
    }));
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
  const count = requiredElement('cart-count');
  count.textContent = String(selected.size);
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
    remove.addEventListener('click', async () => {
      await updateSelection(item, false);
      const buttons = cartItems.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove "]');
      (buttons[Math.min(index, buttons.length - 1)] ?? requiredElement('checkout')).focus();
    });
    actions.append(quantityControl(item), remove);
    top.append(name, actions);
    row.append(top);
    return row;
  }));
}

requiredElement('clear-shortlist').addEventListener('click', () => withShortlistLock(() => {
  syncStoredSelection();
  selected.clear();
  saveSelection('Shortlist cleared.');
  requiredElement('checkout').focus();
}));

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
  requiredElement('add-preset').addEventListener('click', () => withShortlistLock(() => {
    syncStoredSelection();
    if (!activePreset) return;
    const missing = activePreset.skills.filter((id) => !selected.has(id) && skillsById.has(id));
    if (!missing.length) return;
    for (const id of missing) selected.set(id, 1);
    appliedBundles.set(activePreset.id, activePreset.skills);
    saveSelection(`${missing.length} ${missing.length === 1 ? 'skill' : 'skills'} added to your shortlist.`);
    celebrateAddition();
  }));
  loadPresets();
}

const checkout = mountCheckout(
  dialog,
  () => shortlistedItems().map((item) => ({ ...item, quantity: selected.get(item.id) ?? 1 })),
  hideShortlistToast
);

requiredElement('open-cart').addEventListener('click', () => {
  checkout.show(false);
  dialog.showModal();
  const context = cartContext();
  if (context) showShortlistToast(context);
});
dialog.addEventListener('close', hideShortlistToast);

function syncStoredSelection() {
  if (!storageInSync) return;
  const restored = readSelection(validSkillIds);
  if (!restored) return;
  selected.clear();
  for (const [id, quantity] of restored.quantities) selected.set(id, quantity);
  appliedBundles.clear();
  for (const [id, skills] of restored.bundles) appliedBundles.set(id, skills);
  hadItems = restored.hadItems;
}

function refreshShortlist() {
  syncStoredSelection();
  previousContext = cartContext();
  skillCards.render();
  renderCart();
  renderPreset();
  checkout.invalidateSelection();
}
window.addEventListener('pageshow', (event) => { if (event.persisted) refreshShortlist(); });
window.addEventListener('storage', (event) => {
  if (event.storageArea === localStorage && (event.key === shortlistKey || event.key === null)) refreshShortlist();
});

if (location.pathname === '/') {
  const destinations = new Map([['#trips', '/trailhead#trips'], ['#shelf', '/skills'], ['#work', '/experience']]);
  const destination = destinations.get(location.hash);
  if (destination) location.replace(destination);
}
skillCards.render();
renderCart();

function openLinkedContent() {
  const id = location.hash.slice(1);
  if (skillCards.openLinkedSkill(id)) return;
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
    const label = button.getAttribute('aria-label') ?? '';
    // Keep the visible text and the accessible name in step, then reset both.
    const show = (text: string) => {
      button.textContent = text;
      button.setAttribute('aria-label', label.replace(/^Copy/, text));
      window.setTimeout(() => {
        button.textContent = 'Copy';
        button.setAttribute('aria-label', label);
      }, 2500);
    };
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      show('Copied');
      status.textContent = 'Test code copied to the clipboard.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      show('Code selected');
      status.textContent = 'Clipboard unavailable. The test code is selected for manual copying.';
    }
  });
}

window.addEventListener('load', () => requestAnimationFrame(openLinkedContent), { once: true });
window.addEventListener('hashchange', openLinkedContent);
