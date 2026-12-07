import { expect, test } from '@playwright/test';

test('a visitor can open Skills from the portfolio homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/happy path/i);
  await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).first().click();
  await expect(page).toHaveURL('https://sevelova.dev/skills');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the deployed catalogue can read hike data from D1', async ({ request }) => {
  const response = await request.get('/api/hikes');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'ember', available: expect.any(Number) })
  ]));
});
