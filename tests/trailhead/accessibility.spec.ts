import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures';

const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('the catalog and reservation dialog have no axe violations in the selected WCAG rules', async ({ page, trailhead }) => {
  await trailhead.load();
  const catalog = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(catalog.violations).toEqual([]);

  await trailhead.openBooking('Cedar Valley Loop');
  const dialog = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(dialog.violations).toEqual([]);
});

test('a keyboard user can open and dismiss the booking and return focus to its trigger', async ({ page, trailhead }) => {
  await trailhead.load();
  await trailhead.difficulty.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'View itinerary: Cedar Valley Loop' })).toBeFocused();
  await page.keyboard.press('Tab');
  const reserve = trailhead.reserveButton('Cedar Valley Loop');
  await expect(reserve).toBeFocused();

  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Cedar Valley Loop' });
  await expect(dialog.getByRole('textbox', { name: 'Lead guest' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(reserve).toBeFocused();
});
