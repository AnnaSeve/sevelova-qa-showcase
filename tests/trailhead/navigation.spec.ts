import { expect, test } from '../support/fixtures';
import { boxOf } from '../support/helpers';

for (const [width, compact] of [[390, true], [736, true], [737, false], [1200, false]] as const) {
  test(`shows the ${compact ? 'hamburger' : 'full'} navigation at ${width}px with balanced edges`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/trailhead');
    const header = page.getByRole('banner');
    const nav = header.getByRole('navigation', { name: 'Main navigation' });
    const menu = header.getByRole('button', { name: 'Menu' });
    await expect(menu).toHaveCount(compact ? 1 : 0);
    await expect(nav).toHaveCount(compact ? 0 : 1);

    const logo = await boxOf(header.getByRole('link', { name: 'Trailhead.' }));
    const rightControl = await boxOf(header.getByRole('button', { name: compact ? 'Menu' : 'Sign in' }));
    expect(Math.abs(logo.x - (width - rightControl.x - rightControl.width))).toBeLessThan(2);
  });
}

test('the mobile menu traps focus, closes with Escape and resets after resizing', async ({ page, trailhead }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/trailhead');
  const menu = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const hikesLink = nav.getByRole('link', { name: 'Hikes' });
  const dialog = page.getByRole('dialog', { name: 'Menu' });

  await test.step('Focus stays inside the open menu', async () => {
    await menu.click();
    await expect(page.getByRole('button', { name: 'Menu', exact: true, includeHidden: true }))
      .toHaveAttribute('aria-expanded', 'true');
    const close = dialog.getByRole('button', { name: 'Close menu' });
    await expect(close).toBeFocused();
    // Programmatic focus on the page behind must not escape the modal.
    await trailhead.search.evaluate((search: HTMLElement) => search.focus());
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(hikesLink).toBeFocused();
  });

  await test.step('Escape closes it and returns focus', async () => {
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();
  });

  await test.step('Resizing to desktop and back resets the menu', async () => {
    await menu.click();
    await page.setViewportSize({ width: 1024, height: 844 });
    await expect(nav).toBeVisible();
    await expect(menu).toBeHidden();
    await expect(dialog).toBeHidden();
    await expect(hikesLink).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();
  });
});

test('the footer stacks at tablet width and keeps its three links on one row', async ({ page }) => {
  await page.setViewportSize({ width: 607, height: 800 });
  await page.goto('/trailhead/about');
  const footer = page.getByRole('contentinfo');
  const nav = footer.getByRole('navigation', { name: 'Footer navigation' });
  const brand = await boxOf(footer.getByRole('link', { name: 'Trailhead.' }));
  const links = await Promise.all(['Hikes', 'About us', 'Contact'].map((name) => boxOf(nav.getByRole('link', { name }))));
  const email = await boxOf(footer.getByRole('link', { name: 'sevelova.an@gmail.com' }));

  expect(links.map((link) => link.y)).toEqual(links.map(() => links[0].y));
  expect(links[0].y).toBeGreaterThan(brand.y + brand.height);
  expect(email.y).toBeGreaterThan(links[0].y + links[0].height);
  expect(Math.abs(email.x - brand.x)).toBeLessThan(2);
});

test('wheel input cannot scroll the page behind the menu and works again after closing it', async ({ page, trailhead }) => {
  await page.setViewportSize({ width: 390, height: 650 });
  await trailhead.load();
  const menu = page.getByRole('button', { name: 'Menu' });
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  const scrollY = () => page.evaluate(() => window.scrollY);

  await menu.click();
  const lockedPosition = await scrollY();
  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  await page.mouse.move(190, 600);
  await page.mouse.wheel(0, 600);
  // Give the browser two frames to apply any scroll before checking that none happened.
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await scrollY()).toBe(lockedPosition);

  await dialog.getByRole('button', { name: 'Close menu' }).click();
  await expect(dialog).toBeHidden();
  await expect(menu).toBeFocused();
  expect(await scrollY()).toBe(lockedPosition);
  await page.mouse.move(190, 600);
  await page.mouse.wheel(0, 600);
  await expect.poll(scrollY).toBeGreaterThan(lockedPosition);
});
