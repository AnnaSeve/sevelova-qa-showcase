import { expect, test } from '../support/fixtures';
import { contactEmail, recruiter, shortlistStorageKey } from '../support/data';
import { ShortlistDialog, SkillsPage } from '../support/portfolio-pages';

test.describe('recruiter journey', () => {
  test('a recruiter searches, filters and sends selected skills from checkout', async ({ page, layout, skills, shortlist }) => {
    await test.step('Start from Home', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Beyond the happy path.');
      await page.getByRole('link', { name: 'Build a shortlist' }).click();
      await expect(page).toHaveURL('/skills');
    });

    await test.step('Search, recover from an empty search and filter by category', async () => {
      await skills.add('Website migration testing');
      await skills.search.fill('xyzzy');
      await expect(page.getByText('No matching skills.')).toBeVisible();
      // The empty state still pushes the footer to the bottom of the viewport.
      await expect.poll(async () => {
        const box = await layout.footer.boundingBox();
        return box ? box.y + box.height : 0;
      }).toBeGreaterThanOrEqual(page.viewportSize()?.height ?? 0);
      await page.getByRole('button', { name: 'Clear filters' }).click();
      await expect(skills.search).toBeFocused();

      await skills.search.fill('playwright');
      await skills.add('Playwright');
      await skills.search.clear();
      await skills.category('Ways of working').click();
      await expect(skills.card('Playwright')).toBeHidden();
      await skills.add('A suspicious relationship with the happy path');
    });

    await test.step('Check out and send', async () => {
      await shortlist.open(3);
      await expect(shortlist.items).toHaveCount(3);
      await shortlist.checkoutButton.click();
      await expect(shortlist.checkout.heading).toBeFocused();
      await shortlist.checkout.fill({ ...recruiter, message: 'QA for R&D + web' });
      const response = await shortlist.sendAndCapture(() => shortlist.checkout.send.click());
      expect(response.status()).toBe(202);
      expect(response.request().postDataJSON()).toMatchObject({
        ...recruiter, message: 'QA for R&D + web', skills: ['migrations', 'playwright', 'happy-path']
      });
      await expect(shortlist.checkout.confirmation).toBeFocused();
    });
  });

  test('a shortlist starter adds missing skills and keeps manual selections throughout checkout', async ({ page, layout, skills, shortlist }) => {
    await skills.goto();
    await skills.add('API testing');
    await skills.add('Technical SEO testing');
    await shortlist.open(2);
    await shortlist.increase('Technical SEO testing').click();
    await page.keyboard.press('Escape');

    await skills.starter('Surviving a CMS migration').click();
    await expect(skills.starterSkills).toHaveText([
      'Website migration testing', 'CMS testing', 'Technical SEO testing', 'Visual regression testing',
      'Integration testing', 'Accessibility testing', 'Test strategy'
    ]);
    await skills.addPreset.click();
    await expect(page.getByRole('button', { name: 'Skill set already on shortlist' })).toBeDisabled();

    await layout.navLink('Experience').click();
    await shortlist.open(8);
    await expect(shortlist.items).toHaveCount(8);
    await shortlist.checkoutButton.click();
    const reviewed = await shortlist.checkout.reviewSkills();
    for (const skill of ['API testing ×1', 'Technical SEO testing ×2', 'Test strategy ×1']) {
      await expect(reviewed.getByText(skill, { exact: true })).toBeVisible();
    }
  });

  test('quantity messages change from 1 to 5, keep keyboard focus and carry into checkout', async ({ page, shortlist }) => {
    await page.addInitScript((key) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, '["exploratory"]');
    }, shortlistStorageKey);
    await page.goto('/skills');
    await shortlist.open(1);
    const plus = shortlist.increase('Exploratory testing');
    const minus = shortlist.decrease('Exploratory testing');
    await expect(minus).toBeDisabled();

    for (const joke of [
      'The happy path is getting lonely.',
      "I'll investigate that suspicious-looking button, too.",
      'At this point, even the documentation is under investigation.',
      'The application has requested legal representation.'
    ]) {
      await plus.press('Enter');
      await expect(shortlist.dialog.getByText(joke, { exact: true })).toBeVisible();
      await expect(plus).toBeFocused();
    }
    await expect(plus).toBeDisabled();
    await expect(shortlist.toastContext).toHaveText('I appreciate your enthusiasm. There is still only one of me, though.');
    await minus.click();
    await expect(shortlist.dialog.getByText('At this point, even the documentation is under investigation.', { exact: true })).toBeVisible();

    await page.reload();
    await shortlist.open(1);
    await shortlist.checkoutButton.click();
    await expect(await shortlist.checkout.reviewSkills()).toHaveText('Exploratory testing ×4');
    await expect(shortlist.checkout.count).toHaveText('1');
    await expect(shortlist.checkout.details).toContainText('Geralt is an independent contractor and is not included in this offer.');
    await shortlist.checkout.fill(recruiter);
    const response = await shortlist.sendAndCapture(() => shortlist.checkout.send.click());
    expect(response.request().postDataJSON()).toMatchObject({ skills: ['exploratory'], quantities: { exploratory: 4 } });
    await expect(shortlist.checkout.confirmation).toBeVisible();
  });
});

test.describe('email fallback', () => {
  for (const [status, feedback] of [
    [503, 'Direct sending is unavailable.'],
    [429, 'The form has reached its sending limit.']
  ] as const) {
    test(`checkout offers an email draft when sending returns ${status}`, async ({ page, skills, shortlist }) => {
      await page.route('**/api/portfolio/contact', (route) => route.fulfill({ status }));
      await skills.goto();
      await skills.add('API testing');
      await shortlist.open(1);
      await shortlist.checkoutButton.click();
      await shortlist.checkout.fill(recruiter);
      await shortlist.checkout.send.click();

      await expect(shortlist.checkout.status).toContainText(feedback);
      await expect(shortlist.checkout.emailDraft).toHaveAttribute('href', new RegExp(`^mailto:${contactEmail}\\?`));
      const draft = new URL(await shortlist.checkout.emailDraft.getAttribute('href') ?? '');
      expect(draft.searchParams.get('body')).toContain('- API testing');
    });
  }
});

test.describe('persistence', () => {
  test('edits in two tabs preserve both selections and stay in sync', async ({ context, skills, shortlist }) => {
    const other = await context.newPage();
    const otherSkills = new SkillsPage(other);
    const otherShortlist = new ShortlistDialog(other);
    await Promise.all([skills.goto(), otherSkills.goto()]);
    await Promise.all([skills.add('Exploratory testing'), otherSkills.add('Functional testing')]);
    await expect(shortlist.trigger(2)).toBeVisible();
    await expect(otherShortlist.trigger(2)).toBeVisible();

    await other.reload();
    await expect(otherShortlist.trigger(2)).toBeVisible();
    await otherSkills.removeButton('Functional testing').click();
    await expect(shortlist.trigger(1)).toBeVisible();
    await expect(skills.removeButton('Exploratory testing')).toBeVisible();
  });

  test('an unvisited page shows the saved count before the main script loads', async ({ page, skills, shortlist }) => {
    await skills.goto();
    await skills.add('API testing');
    await expect(shortlist.trigger(1)).toBeVisible();

    // Hold the main script back to prove the inline badge script works on its own.
    let releaseScript = () => {};
    const scriptReleased = new Promise<void>((resolve) => { releaseScript = resolve; });
    await page.route('**/portfolio.js', async (route) => {
      await scriptReleased;
      await route.continue();
    }, { times: 1 });

    try {
      await page.goto('/experience', { waitUntil: 'commit' });
      await expect(shortlist.trigger(1)).toBeVisible();
      await expect(shortlist.trigger(0)).toHaveCount(0);
    } finally {
      releaseScript();
    }
    await expect(shortlist.trigger(1)).toBeVisible();
  });

  test('merged skills keep saved interest and old deep links', async ({ page, skills, shortlist }) => {
    await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({
      quantities: { scepticism: 3, questions: 2, ticketing: 1 }
    })), shortlistStorageKey);
    await skills.goto('#skill-scepticism');
    await expect(skills.card('A suspicious relationship with the happy path')).toBeVisible();
    await expect(skills.category('Ways of working')).toHaveAttribute('aria-pressed', 'true');
    await expect(skills.cards).toHaveCount(13);
    await shortlist.open(2);
    await expect(shortlist.quantity('A suspicious relationship with the happy path')).toHaveText('−3+');
    await expect(shortlist.dialog.getByText('Jira & ticket hygiene')).toBeVisible();
  });

  test('blocked storage never undoes the visitor’s picks on the current page', async ({ page, skills, shortlist }) => {
    // Reading works but saving fails, as with a full quota.
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
    });
    await skills.goto();
    await skills.add('API testing');
    await skills.add('Playwright');
    await expect(shortlist.trigger(2)).toBeVisible();
    await shortlist.open(2);
    await expect(shortlist.items).toHaveCount(2);
  });

  test('the shortlist survives a reload and an empty shortlist can still open contact', async ({ page, skills, shortlist }) => {
    await skills.goto();
    await skills.add('API testing');
    await expect(skills.removeButton('API testing')).toBeVisible();
    await page.reload();
    await shortlist.open(1);
    await shortlist.remove('API testing').click();
    await expect(shortlist.contactButton).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(shortlist.trigger(0)).toBeFocused();
  });

  test('the shortlist carries across pages and browser Back returns to Skills', async ({ page, layout, skills, shortlist }) => {
    await skills.goto();
    await skills.add('API testing');
    await layout.navLink('Experience').click();
    await expect(page).toHaveURL('/experience');
    await expect(layout.navLink('Experience')).toHaveAttribute('aria-current', 'page');
    await shortlist.open(1);
    await expect(shortlist.items).toContainText('API testing');
    await shortlist.remove('API testing').click();
    await expect(shortlist.items).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.goBack();
    await expect(page).toHaveURL('/skills');
    await expect(skills.addButton('API testing')).toBeVisible();
    await expect(shortlist.trigger(0)).toBeVisible();
  });
});

test.describe('catalogue', () => {
  test('a card chip opens its category and clears the previous search', async ({ skills }) => {
    await skills.goto();
    await skills.category('All skills').click();
    await skills.search.fill('smart tv testing');
    const card = skills.card('Smart TV testing');
    await expect(card).toContainText('Full HD and 4K resolutions');
    await card.getByRole('button', { name: 'Testing & quality assurance' }).press('Enter');

    const category = skills.category('Testing & quality assurance');
    await expect(category).toHaveAttribute('aria-pressed', 'true');
    await expect(category).toBeFocused();
    await expect(skills.search).toBeEmpty();
    await expect(skills.card('End-to-end testing')).toBeVisible();
    await expect(skills.card('Playwright')).toBeHidden();
  });

  test('the Skills page stays usable when shortlist starters need a retry', async ({ page, skills }) => {
    await page.route('**/api/portfolio/presets', (route) =>
      route.fulfill({ json: [{ id: 'invalid', name: 'Invalid', description: 'Invalid', skills: ['unknown'] }] }), { times: 1 });
    await skills.goto();
    await expect(skills.starters.getByRole('status')).toContainText('Shortlist starters couldn’t load');
    await expect(skills.addButton('API testing')).toBeVisible();
    await skills.starters.getByRole('button', { name: 'Retry loading starters' }).click();
    await expect(skills.starter('Getting ready for release')).toBeFocused();
  });

  for (const [starter, included] of [
    ['Taking ownership of QA', ['Quality ownership', 'Test strategy', 'Risk analysis', 'Independent problem-solving',
      'QA coordination', 'QA process improvement', 'Clear communication']],
    ['Head-to-toe testing', ['Requirements analysis', 'Exploratory testing', 'Functional testing', 'End-to-end testing',
      'API testing', 'Integration testing', 'Systems thinking', 'Release verification']]
  ] as const) {
    test(`the "${starter}" starter previews and adds its skills`, async ({ skills, shortlist }) => {
      await skills.goto();
      await skills.starter(starter).click();
      await expect(skills.starterSkills).toHaveText([...included]);
      await skills.addPreset.click();
      await expect(shortlist.trigger(included.length)).toBeVisible();
    });
  }
});

test.describe('feedback', () => {
  test('adding a skill shows a temporary toast and announces it to screen readers', async ({ page, skills, shortlist }) => {
    await page.clock.install();
    await skills.goto();
    await skills.add('Exploratory testing');
    await expect(shortlist.toast).toHaveText('Exploratory testing added to your shortlist.');
    await expect(skills.removeButton('Exploratory testing')).toBeFocused();
    await page.clock.fastForward(5100);
    await expect(shortlist.toast).toBeHidden();

    await skills.category('Automation & technical skills').click();
    await skills.add('Playwright');
    await expect(shortlist.toastMessage).toHaveText('Playwright added to your shortlist.');
    await expect(shortlist.toastContext).toHaveText('Machines and humans working together. As they should.');
    await expect(shortlist.announcer).toHaveText('Playwright added to your shortlist. Machines and humans working together. As they should.');
  });

  test('clearing a shortlist shows the regression message and an empty inquiry can be sent', async ({ skills, shortlist }) => {
    await skills.goto('#skill-humour');
    await skills.add('Killer sense of humour');
    await shortlist.open(1);
    await expect(shortlist.toastMessage).toHaveText('An unconventional recruitment strategy, but I respect it.');
    await shortlist.clearButton.click();
    await expect(shortlist.toastMessage).toHaveText('Shortlist cleared.');
    await expect(shortlist.toastContext).toHaveText("Regression complete. We're back to the initial state.");
    await shortlist.contactButton.click();
    await shortlist.checkout.fill(recruiter);
    await shortlist.checkout.send.click();
    await expect(shortlist.checkout.confirmation).toBeVisible();
  });
});
