import { expect, test } from '../fixtures';

const trip = 'Ember Ridge Traverse';
const guestName = 'Alex Rivera';

test.beforeEach(async ({ trailhead }) => {
  await trailhead.load();
});

test('books the last spots, persists the receipt, and reopens capacity on cancellation', async ({ page, trailhead }) => {
  const history = trailhead.reservationHistory;
  const soldOut = page.getByRole('button', { name: `Sold out: ${trip}` });

  await test.step('Book all four spots and verify the total and receipt', async () => {
    const dialog = await trailhead.openBooking(trip);
    await dialog.getByRole('textbox', { name: 'Lead guest' }).fill(guestName);
    await dialog.getByRole('spinbutton', { name: 'Group size' }).fill('4');
    await expect(dialog.getByRole('status')).toHaveText('Total: €152');
    await dialog.getByRole('button', { name: 'Confirm reservation' }).click();
    await expect(history.getByRole('status')).toHaveText('Reservation confirmed.');
    await expect(history.getByText(`${trip} · ${guestName} · 4 guests · €152`, { exact: true })).toBeVisible();
    await history.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(soldOut).toBeDisabled();
  });

  await test.step('Reload and cancel the persisted reservation', async () => {
    await page.reload();
    await expect(soldOut).toBeDisabled();
    await page.getByRole('button', { name: 'My reservations' }).click();
    await history.getByRole('button', { name: `Cancel reservation: ${trip} for ${guestName}` }).click();
    await expect(history.getByRole('status')).toHaveText('Reservation cancelled.');
    await expect(history.getByRole('listitem')).toHaveCount(0);
    await history.getByRole('button', { name: 'Close', exact: true }).click();
    const reopened = await trailhead.openBooking(trip);
    await expect(reopened.getByText('4 spots available · €38 / person')).toBeVisible();
  });
});

for (const quantity of ['0', '1.5', '5', '']) {
  test(`rejects group size ${quantity || '(empty)'} and leaves reservations empty`, async ({ page, trailhead }) => {
    const dialog = await trailhead.openBooking(trip);
    await dialog.getByRole('textbox', { name: 'Lead guest' }).fill(guestName);
    const size = dialog.getByRole('spinbutton', { name: 'Group size' });
    await size.fill(quantity);
    await dialog.getByRole('button', { name: 'Confirm reservation' }).click();
    await expect(size).toBeFocused();
    await expect(size).toHaveAccessibleDescription('Enter a whole number from 1 to 4.');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'My reservations' }).click();
    await expect(trailhead.reservationHistory.getByRole('status')).toHaveText('You have no reservations.');
  });
}

test('rejects whitespace-only guest names and focuses the invalid field', async ({ trailhead }) => {
  const dialog = await trailhead.openBooking(trip);
  const guest = dialog.getByRole('textbox', { name: 'Lead guest' });
  await guest.fill('   ');
  await dialog.getByRole('button', { name: 'Confirm reservation' }).click();
  await expect(guest).toBeFocused();
  await expect(guest).toHaveAccessibleDescription('Enter the lead guest’s name.');
  await expect(trailhead.reservationHistory).toBeHidden();
});
