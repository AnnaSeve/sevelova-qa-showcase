import { expect, test } from '../support/fixtures';
import { hikes } from '../support/data';
import { expectNoA11yViolations } from '../support/helpers';

test('the catalog and reservation dialog have no axe violations in the selected WCAG rules', async ({ page, trailhead }) => {
  await trailhead.load();
  await expectNoA11yViolations(page);
  await trailhead.openBooking(hikes.cedar);
  await expectNoA11yViolations(page);
});

test('a keyboard user can open and dismiss the booking and return focus to its trigger', async ({ page, trailhead }) => {
  await trailhead.load();
  await trailhead.difficulty.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: `View itinerary: ${hikes.cedar}` })).toBeFocused();
  await page.keyboard.press('Tab');
  const reserve = trailhead.reserveButton(hikes.cedar);
  await expect(reserve).toBeFocused();

  await page.keyboard.press('Enter');
  const booking = page.getByRole('dialog', { name: hikes.cedar });
  await expect(booking.getByRole('textbox', { name: 'Lead guest' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(booking).toBeHidden();
  await expect(reserve).toBeFocused();
});

test('the sign-in dialog has no axe violations and returns focus when closed', async ({ page, trailhead }) => {
  await trailhead.load();
  await trailhead.signIn.click();
  const dialog = page.getByRole('dialog', { name: 'Sign in' });
  await expect(dialog.getByLabel('Email')).toBeFocused();
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(trailhead.signIn).toBeFocused();
});
