import { expect, test } from '../support/fixtures';
import { portfolioRoutes } from '../support/data';
import { expectNoA11yViolations, headingOutline } from '../support/helpers';

test.describe('axe', () => {
  for (const route of portfolioRoutes) {
    test(`${route} has no axe violations in the selected WCAG rules`, async ({ page }) => {
      await page.goto(route);
      await expectNoA11yViolations(page);
    });
  }

  test('the shortlist and checkout have no axe violations', async ({ page, skills, shortlist }) => {
    await skills.goto();
    await skills.add('API testing');
    await shortlist.open(1);
    await expectNoA11yViolations(page);
    await shortlist.checkoutButton.click();
    await expectNoA11yViolations(page);
  });

  test('dark mode has no axe violations on Skills', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/skills');
    await expectNoA11yViolations(page);
  });
});

test.describe('heading outline', () => {
  for (const route of portfolioRoutes) {
    test(`${route} starts its outline with the h1 and has no empty or hidden-only headings`, async ({ page }) => {
      await page.goto(route);
      const headings = await headingOutline(page);
      expect(headings[0]?.level).toBe('H1');
      expect(headings.filter((heading) => !heading.text)).toEqual([]);
      expect(headings.map((heading) => heading.text)).not.toContain('Nothing here.');
    });
  }

  test('Experience goes h1 → h2 and keeps project names out of the outline', async ({ page }) => {
    await page.goto('/experience');
    await expect(page.getByRole('main').getByRole('heading')).toHaveText([
      'What I’ve tested.', 'QA Engineer · NOTUM Technologies', 'Client projects', 'Education & languages'
    ]);
  });
});

test.describe('keyboard', () => {
  test('the Speedrun editor indents with Tab and lets Esc then Tab move focus out', async ({ page }) => {
    await page.goto('/python-speedrun/');
    const editor = page.getByRole('textbox', { name: 'Code editor' });
    await editor.focus();
    await page.keyboard.press('Tab');
    await expect(editor).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(editor).not.toBeFocused();
  });
});
