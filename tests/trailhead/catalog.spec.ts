import { expect, test } from '../support/fixtures';

test('combines text and difficulty filters, then restores the full catalog', async ({ page, trailhead }) => {
  await trailhead.load();
  await trailhead.search.fill('  RIDGE  ');
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Ember Ridge Traverse']);

  await trailhead.difficulty.selectOption('Easy');
  await expect(page.getByRole('status')).toHaveText('No hikes match your filters.');
  await expect(page.getByRole('article')).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(trailhead.search).toBeEmpty();
  await expect(trailhead.difficulty).toHaveValue('');
  await expect(page.getByRole('article')).toHaveCount(3);
});

test('shows sold-out hikes but disables their reservation action', async ({ page, trailhead }) => {
  await trailhead.load();
  await expect(page.getByRole('button', { name: 'Sold out: Granite Peak Ascent' })).toBeDisabled();
});

test('shows a recoverable error when the catalog returns 503', async ({ page }) => {
  const endpoint = '**/api/hikes';
  await page.route(endpoint, (route) => route.fulfill({ status: 503, json: { error: 'Unavailable' } }), { times: 1 });
  await page.goto('/trailhead');
  await expect(page.getByRole('status')).toHaveText('Hikes could not be loaded. Try again.');
  await expect(page.getByRole('article')).toHaveCount(0);

  const retry = page.getByRole('button', { name: 'Retry loading hikes' });
  await retry.click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(retry).toBeHidden();
  await expect(page.getByRole('searchbox')).toBeFocused();
});
