import { expect, test } from '../support/fixtures';
import { boxOf } from '../support/helpers';

test('the portfolio switches to a right-side menu drawer strictly below 770px', async ({ page, layout }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 770, height: 600 });
  await page.goto('/about-me');
  const current = layout.navLink('About me');
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(layout.menuToggle).toBeHidden();

  await test.step('Below 770px the menu becomes a full-height drawer on the right', async () => {
    await page.setViewportSize({ width: 769, height: 600 });
    await expect(layout.mainNav).toBeHidden();
    await expect(page.getByRole('button', { name: 'Shortlist 0' })).toBeVisible();
    await layout.menuToggle.click();
    await expect(layout.menu).toHaveCSS('animation-name', 'none');
    const drawer = await boxOf(layout.menu);
    expect(drawer.x + drawer.width).toBe(769);
    expect(drawer.height).toBe(600);
    await expect(layout.menuToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(layout.menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  });

  await test.step('Clicks inside keep it open, the backdrop closes it and focus returns', async () => {
    await layout.menu.getByText('Menu', { exact: true }).click();
    await expect(layout.menu).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(layout.menu).toBeHidden();
    await expect(layout.menuToggle).toBeFocused();
    await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');
    await layout.menuToggle.click();
    await page.keyboard.press('Escape');
    await expect(layout.menuToggle).toHaveAttribute('aria-expanded', 'false');
  });

  await test.step('Widening the window closes the drawer and focuses the current link', async () => {
    await layout.menuToggle.click();
    await page.setViewportSize({ width: 770, height: 600 });
    await expect(layout.menu).toBeHidden();
    await expect(current).toBeFocused();
  });

  await test.step('On a phone the drawer leaves a strip of page visible and navigates', async () => {
    await page.setViewportSize({ width: 390, height: 600 });
    await layout.menuToggle.click();
    const drawer = await boxOf(layout.menu);
    expect(drawer.x).toBeGreaterThan(0);
    expect(drawer.x + drawer.width).toBe(390);
    await layout.menu.getByRole('link', { name: 'Case studies' }).click();
    await expect(page).toHaveURL('/case-studies');
    await expect(layout.menu).toBeHidden();
  });
});

test('the header keeps the same position on short and long pages', async ({ page, layout }) => {
  const positions: number[] = [];
  for (const route of ['/', '/skills', '/experience', '/missing-page']) {
    await page.goto(route);
    positions.push((await boxOf(layout.wordmark)).x);
  }
  expect(positions).toEqual(positions.map(() => positions[0]));
});
