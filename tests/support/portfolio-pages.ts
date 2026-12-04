import type { Locator, Page } from '@playwright/test';

export class PortfolioLayout {
  readonly mainNav: Locator;
  readonly menuToggle: Locator;
  readonly menu: Locator;
  readonly wordmark: Locator;
  readonly footer: Locator;

  constructor(readonly page: Page) {
    this.mainNav = page.getByRole('navigation', { name: 'Main navigation' });
    this.menuToggle = page.getByRole('button', { name: 'Menu', exact: true });
    this.menu = page.getByRole('dialog', { name: 'Menu' });
    this.wordmark = page.getByRole('banner').getByRole('link', { name: 'anna. Home' });
    this.footer = page.getByRole('contentinfo');
  }

  navLink(name: string) {
    return this.mainNav.getByRole('link', { name, exact: true });
  }
}

export class SkillsPage {
  readonly search: Locator;
  readonly filters: Locator;
  readonly cards: Locator;
  readonly starters: Locator;
  readonly starterOptions: Locator;
  readonly starterSkills: Locator;
  readonly addPreset: Locator;

  constructor(private readonly page: Page) {
    this.search = page.getByRole('searchbox', { name: 'Find a skill' });
    this.filters = page.getByRole('group', { name: 'Filter shortlist items' });
    this.cards = page.getByRole('main').getByRole('article');
    this.starters = page.getByRole('region', { name: "What's on your QA agenda?" });
    this.starterOptions = page.getByRole('group', { name: 'QA tasks' });
    this.starterSkills = page.getByRole('list', { name: 'Included skills' }).getByRole('listitem');
    this.addPreset = page.getByRole('button', { name: 'Add this skill set', exact: true });
  }

  goto(fragment = '') {
    return this.page.goto(`/skills${fragment}`);
  }

  category(name: string) {
    return this.filters.getByRole('button', { name, exact: true });
  }

  card(skill: string) {
    return this.cards.filter({ has: this.page.getByRole('heading', { name: skill, exact: true }) });
  }

  starter(name: string) {
    return this.starterOptions.getByRole('button', { name, exact: true });
  }

  addButton(skill: string) {
    return this.page.getByRole('button', { name: `Add to shortlist: ${skill}`, exact: true });
  }

  removeButton(skill: string) {
    return this.page.getByRole('button', { name: `Remove from shortlist: ${skill}`, exact: true });
  }

  add(skill: string) {
    return this.addButton(skill).click();
  }
}

export class CheckoutForm {
  readonly heading: Locator;
  readonly email: Locator;
  readonly send: Locator;
  readonly status: Locator;
  readonly confirmation: Locator;
  readonly emailDraft: Locator;
  readonly details: Locator;
  readonly count: Locator;
  private readonly name: Locator;
  private readonly message: Locator;

  constructor(dialog: Locator) {
    this.heading = dialog.getByRole('heading', { name: 'Let’s talk.' });
    this.name = dialog.getByLabel('Your name');
    this.email = dialog.getByLabel('Your email');
    this.message = dialog.getByLabel('What are you hiring for?');
    this.send = dialog.getByRole('button', { name: 'Send shortlist' });
    this.status = dialog.getByRole('status');
    this.confirmation = dialog.getByRole('heading', { name: 'Inquiry received.' });
    this.emailDraft = dialog.getByRole('link', { name: 'Open email draft' });
    this.details = dialog.getByRole('region', { name: 'Order summary' });
    this.count = dialog.getByTestId('checkout-count');
  }

  async fill({ name, email, message }: { name: string; email: string; message?: string }) {
    await this.name.fill(name);
    await this.email.fill(email);
    if (message !== undefined) await this.message.fill(message);
  }

  async reviewSkills() {
    await this.details.getByText('Review selected skills').click();
    return this.details.getByRole('listitem');
  }
}

export class ShortlistDialog {
  readonly dialog: Locator;
  readonly items: Locator;
  readonly checkoutButton: Locator;
  readonly contactButton: Locator;
  readonly clearButton: Locator;
  readonly toast: Locator;
  readonly toastMessage: Locator;
  readonly toastContext: Locator;
  readonly announcer: Locator;
  readonly checkout: CheckoutForm;

  constructor(private readonly page: Page) {
    // A test id, because the dialog's accessible name changes from shortlist to checkout.
    this.dialog = page.getByTestId('shortlist');
    this.items = this.dialog.getByRole('list', { name: 'Shortlisted skills' }).getByRole('listitem');
    this.checkoutButton = this.dialog.getByRole('button', { name: 'Checkout', exact: true });
    this.contactButton = this.dialog.getByRole('button', { name: 'Contact Anna', exact: true });
    this.clearButton = this.dialog.getByRole('button', { name: 'Clear shortlist' });
    // The toast is decorative (aria-hidden); screen readers get the same text from the announcer.
    this.toast = page.getByTestId('toast');
    this.toastMessage = page.getByTestId('toast-message');
    this.toastContext = page.getByTestId('toast-context');
    this.announcer = page.getByTestId('cart-announcer');
    this.checkout = new CheckoutForm(this.dialog);
  }

  trigger(count: number) {
    return this.page.getByRole('button', { name: `Shortlist ${count}`, exact: true });
  }

  open(count: number) {
    return this.trigger(count).click();
  }

  remove(skill: string) {
    return this.dialog.getByRole('button', { name: `Remove ${skill}`, exact: true });
  }

  increase(skill: string) {
    return this.dialog.getByRole('button', { name: `Increase quantity for ${skill}`, exact: true });
  }

  decrease(skill: string) {
    return this.dialog.getByRole('button', { name: `Decrease quantity for ${skill}`, exact: true });
  }

  quantity(skill: string) {
    return this.dialog.getByRole('group', { name: `Quantity for ${skill}` });
  }

  /** Waits for the contact request triggered by `action` and returns it. */
  async sendAndCapture(action: () => Promise<void>) {
    const response = this.page.waitForResponse((result) => result.url().endsWith('/api/portfolio/contact'));
    await action();
    return response;
  }
}
