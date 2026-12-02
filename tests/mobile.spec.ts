import { expect, test } from './fixtures';

test('completes a reservation on a phone without horizontal overflow', async ({ page, trailhead }) => {
  await trailhead.load();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await trailhead.difficulty.selectOption('Easy');
  await expect(page.getByRole('article')).toHaveCount(1);
  const dialog = await trailhead.openBooking('Cedar Valley Loop');
  await dialog.getByRole('textbox', { name: 'Lead guest' }).fill('Alex Rivera');
  await dialog.getByRole('button', { name: 'Confirm reservation' }).tap();
  await expect(trailhead.reservationHistory.getByRole('status')).toHaveText('Reservation confirmed.');
});

test('opens the hike page on a phone without horizontal overflow', async ({ page }) => {
  await page.goto('/hikes/cedar');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Cedar Valley Loop' })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Route plan' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Reserve', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});

test('opens Contact through the hamburger menu on a phone', async ({ page }) => {
  await page.goto('/trailhead');
  const menu = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav).toBeHidden();
  await menu.tap();
  await nav.getByRole('link', { name: 'Contact' }).tap();
  await expect(page).toHaveURL('/trailhead/contact');
  await expect(page.getByRole('heading', { name: 'Contact', exact: true })).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('tapping inside keeps the menu open and tapping the backdrop dismisses it', async ({ page }) => {
  await page.goto('/trailhead');
  const toggle = page.getByRole('button', { name: 'Menu' });
  await toggle.tap();
  const dialog = page.getByRole('dialog', { name: 'Menu' });

  await dialog.getByRole('heading', { name: 'Menu' }).tap();
  await expect(dialog).toBeVisible();
  const panel = await dialog.boundingBox();
  expect(panel).not.toBeNull();
  await page.touchscreen.tap(panel!.x / 2, panel!.y + panel!.height / 2);

  await expect(dialog).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('sign-in opens from the menu and returns focus to the hamburger when dismissed', async ({ page }) => {
  await page.goto('/trailhead');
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

test('opens the new portfolio shortlist on a phone without horizontal overflow', async ({ page }) => {
  await page.goto('/skills');
  await page.getByRole('button', { name: 'Add to shortlist: API testing' }).tap();
  await page.getByRole('button', { name: 'Shortlist 1', exact: true }).tap();
  const cart = page.getByRole('dialog');
  await expect(cart.getByRole('listitem')).toContainText('API testing');
  await cart.getByRole('button', { name: 'Checkout' }).tap();
  await expect(cart.getByLabel('Your email')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('all seven QA skill sets fit on mobile, including the longest preview', async ({ page }) => {
  await page.goto('/skills');
  const options = page.getByRole('group', { name: 'QA tasks' });
  await expect(options.getByRole('button')).toHaveCount(7);
  await options.getByRole('button', { name: 'Beyond functional.' }).tap();
  await expect(page.getByRole('list', { name: 'Included skills' }).getByRole('listitem')).toHaveCount(8);
  await expect(page.getByRole('button', { name: 'Add this skill set' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('a long mobile shortlist scrolls to checkout and shows one contextual message', async ({ page }) => {
  await page.goto('/skills');
  const presets = page.getByRole('group', { name: 'QA tasks' });
  const add = page.getByRole('button', { name: 'Add this skill set', exact: true });
  for (const name of ['Building meaningful automation', 'Head-to-toe testing']) {
    await presets.getByRole('button', { name, exact: true }).tap();
    await add.tap();
  }
  await page.getByRole('button', { name: 'Shortlist 15', exact: true }).tap();
  const cart = page.getByRole('dialog');
  await expect(cart.getByRole('listitem')).toHaveCount(15);
  await expect(cart.locator('#shortlist-toast:popover-open')).toHaveText('A rather comprehensive QA configuration.');
  await expect(cart.getByText('Ambitious. I like it.')).toBeHidden();
  await cart.getByRole('button', { name: 'Checkout', exact: true }).tap();
  await expect(cart.locator('#checkout-count')).toHaveText('15');
  await expect(cart.getByRole('button', { name: 'Send shortlist' })).toBeVisible();
});
