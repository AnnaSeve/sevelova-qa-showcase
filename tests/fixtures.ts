import { expect, test as base, type Page } from '@playwright/test';

class Trailhead {
  constructor(readonly page: Page) {}

  readonly search = this.page.getByRole('searchbox', { name: 'Search hikes' });
  readonly difficulty = this.page.getByRole('combobox', { name: 'Difficulty' });
  readonly reservationHistory = this.page.getByRole('dialog', { name: 'My reservations' });

  reserveButton(trip: string) {
    return this.page.getByRole('button', { name: `Reserve: ${trip}`, exact: true });
  }

  async load() {
    await this.page.goto('/trailhead');
    await expect(this.page.getByRole('article').first()).toBeVisible();
  }

  async openBooking(trip: string) {
    await this.reserveButton(trip).click();
    return this.page.getByRole('dialog', { name: trip });
  }
}

export const test = base.extend<{ trailhead: Trailhead }>({
  trailhead: async ({ page }, use) => {
    await use(new Trailhead(page));
  },
});

export { expect };
