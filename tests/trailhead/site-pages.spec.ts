import { expect, test } from '../support/fixtures';

test('opens About from the navbar and Contact from the footer', async ({ page }) => {
  await page.goto('/trailhead');
  const mainNav = page.getByRole('navigation', { name: 'Main navigation' });
  const footerNav = page.getByRole('navigation', { name: 'Footer navigation' });

  await mainNav.getByRole('link', { name: 'About us' }).click();
  await expect(page).toHaveURL('/trailhead/about');
  await expect(page.getByRole('heading', { name: 'About Trailhead', level: 1 })).toBeVisible();
  await expect(mainNav.getByRole('link', { name: 'About us' })).toHaveAttribute('aria-current', 'page');

  await footerNav.getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL('/trailhead/contact');
  await expect(page.getByRole('heading', { name: 'Contact', level: 1 })).toBeVisible();
  await expect(mainNav.getByRole('link', { name: 'Contact' })).toHaveAttribute('aria-current', 'page');
});

test('contact rejects an invalid email, then accepts a valid demo message', async ({ page }) => {
  await page.goto('/trailhead/contact');
  const form = page.getByRole('form');
  const email = form.getByLabel('Email');
  const submit = form.getByRole('button', { name: 'Submit demo message' });
  await form.getByLabel('Name').fill('Alex Rivera');
  await email.fill('invalid-email');
  await form.getByLabel('Message').fill('What should I bring on the hike?');
  await submit.click();
  await expect(email).toBeFocused();
  await expect(form.getByRole('status')).toBeHidden();

  await email.fill('alex@example.com');
  await submit.click();
  await expect(form.getByRole('status')).toHaveText('Demo message accepted.');
  await expect(email).toBeEmpty();
});

test('the Contact page and footer link to the same email and LinkedIn profile', async ({ page }) => {
  await page.goto('/trailhead/contact');
  for (const location of [page.getByRole('main'), page.getByRole('contentinfo')]) {
    await expect(location.getByRole('link', { name: 'sevelova.an@gmail.com' }))
      .toHaveAttribute('href', 'mailto:sevelova.an@gmail.com');
    await expect(location.getByRole('link', { name: 'LinkedIn' }))
      .toHaveAttribute('href', 'https://www.linkedin.com/in/anna-sevelova/');
  }
});
