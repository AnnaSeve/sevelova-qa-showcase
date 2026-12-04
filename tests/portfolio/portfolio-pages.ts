import { test as base, type Locator, type Page } from '@playwright/test';

export class SkillsPage {
  readonly search: Locator;
  readonly filters: Locator;
  readonly presets: Locator;
  readonly addPreset: Locator;

  constructor(private readonly page: Page) {
    this.search = page.getByRole('searchbox', { name: 'Find a skill' });
    this.filters = page.getByRole('group', { name: 'Filter shortlist items' });
    this.presets = page.getByRole('group', { name: 'QA tasks' });
    this.addPreset = page.getByRole('button', { name: 'Add this skill set', exact: true });
  }

  goto() {
    return this.page.goto('/skills');
  }

  category(name: string) {
    return this.filters.getByRole('button', { name, exact: true });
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
  readonly email: Locator;
  readonly send: Locator;
  readonly confirmation: Locator;
  readonly emailDraft: Locator;
  readonly details: Locator;
  private readonly name: Locator;
  private readonly message: Locator;

  constructor(dialog: Locator) {
    this.name = dialog.getByLabel('Your name');
    this.email = dialog.getByLabel('Your email');
    this.message = dialog.getByLabel('What are you hiring for?');
    this.send = dialog.getByRole('button', { name: 'Send shortlist' });
    this.confirmation = dialog.getByRole('heading', { name: 'Inquiry received.' });
    this.emailDraft = dialog.getByRole('link', { name: 'Open email draft' });
    this.details = dialog.getByRole('region', { name: 'Order summary' });
  }

  async fill({ name, email, message }: { name: string; email: string; message?: string }) {
    await this.name.fill(name);
    await this.email.fill(email);
    if (message !== undefined) await this.message.fill(message);
  }
}

export class ShortlistDialog {
  readonly dialog: Locator;
  readonly items: Locator;
  readonly checkoutButton: Locator;
  readonly contactButton: Locator;
  readonly checkout: CheckoutForm;

  constructor(private readonly page: Page) {
    // The accessible name changes when the dialog moves from shortlist to checkout.
    this.dialog = page.locator('#shortlist');
    this.items = this.dialog.locator('#cart-items').getByRole('listitem');
    this.checkoutButton = this.dialog.getByRole('button', { name: 'Checkout', exact: true });
    this.contactButton = this.dialog.getByRole('button', { name: 'Contact Anna', exact: true });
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
}

export const test = base.extend<{ skills: SkillsPage; shortlist: ShortlistDialog }>({
  skills: async ({ page }, use) => {
    await use(new SkillsPage(page));
  },
  shortlist: async ({ page }, use) => {
    await use(new ShortlistDialog(page));
  }
});
