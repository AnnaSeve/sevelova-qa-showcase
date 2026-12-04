import { expect, test } from '../support/fixtures';

test('opens a dedicated hike page and carries the selected hike through to booking', async ({ page, trailhead }) => {
  await trailhead.load();
  const trip = 'Ember Ridge Traverse';
  await page.getByRole('link', { name: `View itinerary: ${trip}` }).click();

  await expect(page).toHaveURL('/hikes/ember');
  await expect(page).toHaveTitle(`${trip} | Trailhead`);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: trip, level: 1 })).toBeVisible();
  await expect(main.getByRole('region', { name: 'At a glance' })).toContainText('About 5 hours');
  await expect(main.getByRole('listitem')).toHaveText([
    /08:30.*Meet at the meadow gate/,
    /10:15.*Reach the ridgeline/,
    /12:00.*Sheltered lunch stop/
  ]);
  await expect(main.getByRole('region', { name: 'What to bring' })).toContainText('Hiking boots, a windproof layer, water, and lunch.');

  const reserve = main.getByRole('button', { name: 'Reserve', exact: true });
  await reserve.click();
  const booking = page.getByRole('dialog', { name: trip });
  await expect(booking.getByRole('textbox', { name: 'Lead guest' })).toBeFocused();
  await expect(booking.getByText('4 spots available · €38 / person')).toBeVisible();
  await booking.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(reserve).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL('/trailhead');
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('a direct link opens the sold-out hike and recovers from a temporary API failure', async ({ page }) => {
  await page.route('**/api/hikes/granite', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto('/hikes/granite');
  const main = page.getByRole('main');
  await expect(main.getByRole('status')).toHaveText('The hike could not be loaded. Try again.');
  await main.getByRole('button', { name: 'Retry loading hike' }).click();
  await expect(main.getByRole('heading', { name: 'Granite Peak Ascent' })).toBeFocused();
  await expect(main.getByRole('heading', { name: 'Route plan' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Sold out' })).toBeDisabled();
});

test('an unknown hike returns the branded 404 with ways back to the portfolio', async ({ page }) => {
  const response = await page.goto('/hikes/unknown');
  expect(response?.status()).toBe(404);
  const content = page.getByRole('main');
  await expect(content.getByRole('heading', { name: 'Off the happy path.' })).toBeVisible();
  await content.getByRole('link', { name: 'Skills' }).click();
  await expect(page).toHaveURL('/skills');
});
