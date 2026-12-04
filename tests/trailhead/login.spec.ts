import { expect, test } from '../support/fixtures';
import { demoAccount, hikes } from '../support/data';

test('rejects an incorrect password and allows retrying with the demo account', async ({ trailhead }) => {
  await trailhead.load();
  const dialog = await trailhead.logIn({ ...demoAccount, password: 'wrong-password' });
  const password = dialog.getByLabel('Password', { exact: true });
  await expect(dialog.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(password).toBeFocused();

  await password.fill(demoAccount.password);
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await expect(dialog).toBeHidden();
  await expect(trailhead.myAccount).toBeFocused();
});

test('keeps account reservations across reloads and hides them after sign-out', async ({ page, trailhead }) => {
  await trailhead.load();
  const history = trailhead.reservationHistory;

  await test.step('Sign in and book a hike', async () => {
    await trailhead.logIn();
    const booking = await trailhead.openBooking(hikes.cedar);
    await booking.book({ guest: 'Alex Rivera' });
    await expect(history.getByRole('status')).toHaveText('Reservation confirmed.');
  });

  await test.step('Reload and verify that the account can still see the reservation', async () => {
    await page.reload();
    await expect(trailhead.myAccount).toBeVisible();
    await trailhead.myReservations.click();
    await expect(history.getByRole('listitem')).toContainText(`${hikes.cedar} · Alex Rivera`);
    await history.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await test.step('Sign out and verify that the guest view excludes the account reservation', async () => {
    await trailhead.myAccount.click();
    const account = page.getByRole('dialog', { name: 'Your account' });
    await expect(account).toContainText(demoAccount.email);
    await account.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(account).toBeHidden();
    await expect(trailhead.myAccount).toBeFocused();
    await trailhead.myAccount.click();
    await account.getByRole('button', { name: 'Sign out' }).click();
    await expect(trailhead.signIn).toBeFocused();
    await page.reload();
    await expect(trailhead.signIn).toBeVisible();
    await trailhead.myReservations.click();
    await expect(history.getByRole('status')).toHaveText('You have no reservations.');
  });
});
