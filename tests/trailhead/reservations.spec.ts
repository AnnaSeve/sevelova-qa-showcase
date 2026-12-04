import { expect, test } from '../support/fixtures';
import { hikes } from '../support/data';

const trip = hikes.ember;
const guest = 'Alex Rivera';

test.beforeEach(async ({ trailhead }) => {
  await trailhead.load();
});

test('books the last spots, persists the receipt, and reopens capacity on cancellation', async ({ page, trailhead }) => {
  const history = trailhead.reservationHistory;
  const soldOut = page.getByRole('button', { name: `Sold out: ${trip}` });

  await test.step('Book all four spots and verify the total and receipt', async () => {
    const booking = await trailhead.openBooking(trip);
    await booking.guest.fill(guest);
    await booking.groupSize.fill('4');
    await expect(booking.total).toHaveText('Total: €152');
    await booking.confirm.click();
    await expect(history.getByRole('status')).toHaveText('Reservation confirmed.');
    await expect(history.getByText(`${trip} · ${guest} · 4 guests · €152`, { exact: true })).toBeVisible();
    await history.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(soldOut).toBeDisabled();
  });

  await test.step('Reload and cancel the persisted reservation', async () => {
    await page.reload();
    await expect(soldOut).toBeDisabled();
    await trailhead.myReservations.click();
    await history.getByRole('button', { name: `Cancel reservation: ${trip} for ${guest}` }).click();
    await expect(history.getByRole('status')).toHaveText('Reservation cancelled.');
    await expect(history.getByRole('listitem')).toHaveCount(0);
    await history.getByRole('button', { name: 'Close', exact: true }).click();
    const reopened = await trailhead.openBooking(trip);
    await expect(reopened.dialog.getByText('4 spots available · €38 / person')).toBeVisible();
  });
});

for (const groupSize of ['0', '1.5', '5', '']) {
  test(`rejects group size ${groupSize || '(empty)'} and leaves reservations empty`, async ({ trailhead }) => {
    const booking = await trailhead.openBooking(trip);
    await booking.book({ guest, groupSize });
    await expect(booking.groupSize).toBeFocused();
    await expect(booking.groupSize).toHaveAccessibleDescription('Enter a whole number from 1 to 4.');
    await booking.close.click();
    await trailhead.myReservations.click();
    await expect(trailhead.reservationHistory.getByRole('status')).toHaveText('You have no reservations.');
  });
}

test('rejects whitespace-only guest names and focuses the invalid field', async ({ trailhead }) => {
  const booking = await trailhead.openBooking(trip);
  await booking.book({ guest: '   ' });
  await expect(booking.guest).toBeFocused();
  await expect(booking.guest).toHaveAccessibleDescription('Enter the lead guest’s name.');
  await expect(trailhead.reservationHistory).toBeHidden();
});
