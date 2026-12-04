import { expect, type Locator, type Page } from '@playwright/test';
import { demoAccount } from './data';

export class Trailhead {
  readonly search: Locator;
  readonly difficulty: Locator;
  readonly hikes: Locator;
  readonly reservationHistory: Locator;
  readonly myReservations: Locator;
  readonly signIn: Locator;
  readonly myAccount: Locator;

  constructor(readonly page: Page) {
    // includeHidden keeps the locator valid while a modal makes the page inert.
    this.search = page.getByRole('searchbox', { name: 'Search hikes', includeHidden: true });
    this.difficulty = page.getByRole('combobox', { name: 'Difficulty' });
    this.hikes = page.getByRole('article');
    this.reservationHistory = page.getByRole('dialog', { name: 'My reservations' });
    this.myReservations = page.getByRole('button', { name: 'My reservations' });
    this.signIn = page.getByRole('button', { name: 'Sign in' });
    this.myAccount = page.getByRole('button', { name: 'My account' });
  }

  reserveButton(trip: string) {
    return this.page.getByRole('button', { name: `Reserve: ${trip}`, exact: true });
  }

  async load() {
    await this.page.goto('/trailhead');
    await expect(this.hikes.first()).toBeVisible();
  }

  async openBooking(trip: string) {
    await this.reserveButton(trip).click();
    return new BookingDialog(this.page.getByRole('dialog', { name: trip }));
  }

  async logIn({ email, password }: { email: string; password: string } = demoAccount) {
    await this.signIn.click();
    const dialog = this.page.getByRole('dialog', { name: 'Sign in' });
    await dialog.getByLabel('Email').fill(email);
    await dialog.getByLabel('Password', { exact: true }).fill(password);
    await dialog.getByRole('button', { name: 'Sign in' }).click();
    return dialog;
  }
}

export class BookingDialog {
  readonly guest: Locator;
  readonly groupSize: Locator;
  readonly confirm: Locator;
  readonly close: Locator;
  readonly total: Locator;

  constructor(readonly dialog: Locator) {
    this.guest = dialog.getByRole('textbox', { name: 'Lead guest' });
    this.groupSize = dialog.getByRole('spinbutton', { name: 'Group size' });
    this.confirm = dialog.getByRole('button', { name: 'Confirm reservation' });
    this.close = dialog.getByRole('button', { name: 'Close', exact: true });
    this.total = dialog.getByRole('status');
  }

  async book({ guest, groupSize }: { guest: string; groupSize?: string }) {
    await this.guest.fill(guest);
    if (groupSize !== undefined) await this.groupSize.fill(groupSize);
    await this.confirm.click();
  }
}
