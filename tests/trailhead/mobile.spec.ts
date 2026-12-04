import { expect, test } from '../support/fixtures';
import { hikes } from '../support/data';
import { boxOf, expectNoHorizontalOverflow } from '../support/helpers';

test('completes a reservation on a phone without horizontal overflow', async ({ page, trailhead }) => {
  await trailhead.load();
  await expectNoHorizontalOverflow(page);
  await trailhead.difficulty.selectOption('Easy');
  await expect(trailhead.hikes).toHaveCount(1);
  const booking = await trailhead.openBooking(hikes.cedar);
  await booking.guest.fill('Alex Rivera');
  await booking.confirm.tap();
  await expect(trailhead.reservationHistory.getByRole('status')).toHaveText('Reservation confirmed.');
});

test('opens the hike page on a phone without horizontal overflow', async ({ page }) => {
  await page.goto('/hikes/cedar');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: hikes.cedar })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Route plan' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Reserve', exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test.describe('menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/trailhead');
  });

  test('opens Contact through the hamburger menu', async ({ page }) => {
    const toggle = page.getByRole('button', { name: 'Menu' });
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav).toBeHidden();
    await toggle.tap();
    await nav.getByRole('link', { name: 'Contact' }).tap();
    await expect(page).toHaveURL('/trailhead/contact');
    await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('tapping inside keeps the menu open and tapping the backdrop dismisses it', async ({ page }) => {
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.tap();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.getByRole('heading', { name: 'Menu' }).tap();
    await expect(menu).toBeVisible();

    const panel = await boxOf(menu);
    await page.touchscreen.tap(panel.x / 2, panel.y + panel.height / 2);
    await expect(menu).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('sign-in opens from the menu and returns focus to the hamburger when dismissed', async ({ page }) => {
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.tap();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.getByRole('button', { name: 'Sign in' }).tap();

    const login = page.getByRole('dialog', { name: 'Sign in' });
    await expect(menu).toBeHidden();
    await expect(login.getByLabel('Email')).toBeFocused();
    await login.getByRole('button', { name: 'Close', exact: true }).tap();
    await expect(toggle).toBeFocused();
  });
});
