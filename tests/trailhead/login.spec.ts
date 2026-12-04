import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures';

const email = 'guest@trailhead.example';
const password = 'TrailheadDemo!';

test('rejects an incorrect password and allows retrying with the demo account', async ({ page, trailhead }) => {
  await trailhead.load();
  const signIn = page.getByRole('button', { name: 'Sign in' });
  await signIn.click();

  const dialog = page.getByRole('dialog', { name: 'Sign in' });
  const submit = dialog.getByRole('button', { name: 'Sign in' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password', { exact: true }).fill('wrong-password');
  await submit.click();
  await expect(dialog.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(dialog.getByLabel('Password', { exact: true })).toBeFocused();

  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'My account' })).toBeFocused();
});

test('keeps account reservations across reloads and hides them after sign-out', async ({ page, trailhead }) => {
  await trailhead.load();
  const signIn = page.getByRole('button', { name: 'Sign in' });
  const myAccount = page.getByRole('button', { name: 'My account' });
  const history = trailhead.reservationHistory;

  await test.step('Sign in and book a hike', async () => {
    await signIn.click();
    const login = page.getByRole('dialog', { name: 'Sign in' });
    await login.getByLabel('Email').fill(email);
    await login.getByLabel('Password', { exact: true }).fill(password);
    await login.getByRole('button', { name: 'Sign in' }).click();

    const booking = await trailhead.openBooking('Cedar Valley Loop');
    await booking.getByRole('textbox', { name: 'Lead guest' }).fill('Alex Rivera');
    await booking.getByRole('button', { name: 'Confirm reservation' }).click();
    await expect(history.getByRole('status')).toHaveText('Reservation confirmed.');
  });

  await test.step('Reload and verify that the account can still see the reservation', async () => {
    await page.reload();
    await expect(myAccount).toBeVisible();
    await page.getByRole('button', { name: 'My reservations' }).click();
    await expect(history.getByRole('listitem')).toContainText('Cedar Valley Loop · Alex Rivera');
    await history.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await test.step('Sign out and verify that the guest view excludes the account reservation', async () => {
    await myAccount.click();
    const account = page.getByRole('dialog', { name: 'Your account' });
    await expect(account).toContainText(email);
    await account.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(account).toBeHidden();
    await expect(myAccount).toBeFocused();
    await myAccount.click();
    await account.getByRole('button', { name: 'Sign out' }).click();
    await expect(signIn).toBeFocused();
    await page.reload();
    await expect(signIn).toBeVisible();
    await page.getByRole('button', { name: 'My reservations' }).click();
    await expect(history.getByRole('status')).toHaveText('You have no reservations.');
  });
});

test('the sign-in dialog has no axe violations in the selected WCAG rules', async ({ page, trailhead }) => {
  await trailhead.load();
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign in' });
  await expect(dialog.getByLabel('Email')).toBeFocused();
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(result.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeFocused();
});
