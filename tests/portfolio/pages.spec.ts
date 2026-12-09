import { readdirSync } from 'node:fs';
import { expect, test } from '../support/fixtures';
import { byFragment } from '../support/helpers';

test.describe('Home', () => {
  test('introduces Anna in six labelled sections and the footer year follows the clock', async ({ page, layout }) => {
    await page.clock.setFixedTime(new Date('2032-06-15T12:00:00Z'));
    await page.goto('/');
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }))
      .toHaveText(['One QA. Many applications.', 'Configure your QA.', 'QA in practice.', 'Don’t take my word for it.', 'Let’s talk.']);
    const about = page.getByRole('region', { name: 'One QA. Many applications.' });
    await expect(about).toContainText('a healthy dose of scepticism and a killer sense of humour');
    await expect(page.getByRole('region', { name: 'Configure your QA.' }).getByRole('link', { name: 'Build a shortlist' }))
      .toHaveAttribute('href', '/skills');
    await expect(layout.footer.getByText('© 2032 Anna Ševelová')).toBeVisible();
    await page.goto('/experience');
    await expect(layout.footer.getByText('© 2032 Anna Ševelová')).toBeVisible();
  });

  test('serves a decodable portrait without a visible caption', async ({ page, request }) => {
    await page.goto('/');
    const portrait = page.getByRole('img', { name: 'Anna Ševelová, QA engineer, smiling with Geralt, her blue-tongued skink, on her arm.' });
    await expect(portrait).toBeVisible();
    await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(733);
    const asset = await request.get('/anna-sevelova-with-geralt-blue-tongued-skink.webp');
    expect(asset.ok()).toBe(true);
    expect(asset.headers()['content-type']).toBe('image/webp');
  });

  test('a featured project opens its accordion and its skill chip reveals the matching card', async ({ page, skills, shortlist }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Explore the Scenic Group project' }).click();
    await expect(page).toHaveURL('/experience#project-scenic');
    const scenic = byFragment(page, 'project-scenic');
    await expect(scenic).toHaveAttribute('open', '');
    await expect(scenic.locator('summary')).toBeFocused();
    await scenic.getByRole('link', { name: 'Test strategy', exact: true }).click();

    await expect(page).toHaveURL('/skills#skill-test-strategy');
    await expect(byFragment(page, 'skill-test-strategy')).toBeFocused();
    await expect(skills.category('Strategy & analytical skills')).toHaveAttribute('aria-pressed', 'true');
    await skills.add('Test strategy');
    await expect(shortlist.trigger(1)).toBeVisible();
  });
});

test.describe('About me', () => {
  test('links back to Home and on to the case studies', async ({ page, layout }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'More about me' }).click();
    await expect(page).toHaveURL('/about-me');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('One QA. Many applications.');
    await expect(layout.navLink('About me')).toHaveAttribute('aria-current', 'page');
    await layout.navLink('Case studies').click();
    await expect(page).toHaveURL('/case-studies');
  });

  test('keeps the career story in the hero and the rest in its own sections', async ({ page }) => {
    await page.goto('/about-me');
    await expect(page.getByRole('main').getByRole('heading')).toHaveText([
      'One QA. Many applications.', 'Test cases, not checklists.', 'Never casual about it.'
    ]);
    await expect(page.getByRole('region', { name: 'Never casual about it.' })).toContainText('Sherlock Holmes');
  });

  test('offers the CV as English and Czech PDF downloads', async ({ page, request }) => {
    await page.goto('/about-me');
    for (const [name, path] of [
      ['Download CV, English PDF', '/cv/Anna_Sevelova_CV_EN.pdf'],
      ['Download CV, Čeština PDF', '/cv/Anna_Sevelova_CV_CZ.pdf']
    ] as const) {
      const link = page.getByRole('link', { name });
      await expect(link).toHaveAttribute('href', path);
      await expect(link).toHaveAttribute('download', '');
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('application/pdf');
      expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
    }
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download CV, English PDF' }).click();
    expect((await download).suggestedFilename()).toBe('Anna_Sevelova_CV_EN.pdf');
  });
});

test.describe('Experience', () => {
  test('project entries expand by keyboard, one at a time, and link their Notum case studies', async ({ page }) => {
    await page.goto('/experience');
    const axi = byFragment(page, 'project-axi');
    const scenic = byFragment(page, 'project-scenic');
    const meilisearch = byFragment(page, 'project-meilisearch');
    const axiLink = axi.getByRole('link', { name: 'Read the Notum case study for Axi' });

    await expect(axiLink).toBeHidden();
    await axi.locator('summary').press('Enter');
    await expect(axi.getByText(/I led QA for the migration/)).toBeVisible();
    await expect(axiLink).toHaveAttribute('href', 'https://www.notum.tech/case-studies/axi-umbraco-to-strapi-migration');

    await scenic.getByText('Scenic Group · QA strategy & consulting').click();
    await expect(axiLink).toBeHidden();
    await expect(scenic.getByText(/stayed involved as a QA consultant/)).toBeVisible();
    await expect(scenic.getByRole('link', { name: 'Read the Notum case study for Scenic Group' }))
      .toHaveAttribute('href', /from-twelve-websites-to-one-platform/);

    await meilisearch.getByText('Meilisearch · CMS migration').click();
    await expect(scenic.getByText(/stayed involved as a QA consultant/)).toBeHidden();
    await expect(meilisearch.getByRole('link', { name: 'Read the Notum case study for Meilisearch' }))
      .toHaveAttribute('href', /how-we-helped-meilisearch/);
  });
});

test.describe('Case studies', () => {
  test('the Trailhead study links its published specs, copies them and returns to the right card', async ({ page, request }) => {
    await page.goto('/case-studies');
    const apiTestPath = await page.getByRole('link', { name: 'Read the API test' }).getAttribute('href');
    await page.getByRole('link', { name: 'Read the browser test' }).click();
    await expect(page).toHaveURL('/case-studies/trailhead/tests#browser-booking');
    const browserSpec = byFragment(page, 'browser-booking');
    await expect(browserSpec.getByRole('code')).toContainText('books the last spots');

    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy reservations.spec.ts' }).click();
    const raw = await request.get('/case-studies/trailhead/booking.spec.ts');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(await raw.text());

    await page.goto(apiTestPath ?? '');
    await expect(byFragment(page, 'api-booking').getByRole('code')).toContainText('reserves shared capacity atomically');
    await expect(page.getByTestId('spec')).toHaveCount(readdirSync(new URL('../trailhead/', import.meta.url)).filter(name => name.endsWith('.spec.ts')).length);
    await page.getByRole('link', { name: /Back to case studies/ }).click();
    await page.getByRole('link', { name: 'Try the Trailhead demo' }).click();
    await expect(page).toHaveURL('/trailhead');
    await page.getByRole('link', { name: 'Back to Anna’s portfolio' }).click();
    await expect(page).toHaveURL('/case-studies#trailhead-case');
  });

  test('the portfolio study links to expandable browser and API specs', async ({ page }) => {
    await page.goto('/case-studies');
    const study = page.getByRole('article', { name: 'This portfolio' });
    await expect(study.getByRole('link', { name: 'View the GitHub repository' })).toBeVisible();
    await study.getByText('Testing infrastructure').click();
    await expect(study.getByText(/isolated, in-memory SQLite/)).toBeVisible();
    await study.getByRole('link', { name: 'Read the portfolio tests' }).click();

    await expect(page).toHaveURL('/case-studies/portfolio/tests');
    await expect(page.getByRole('heading', { name: 'Portfolio Playwright tests.' })).toBeVisible();
    const sources = ['../portfolio/', '../trailhead/', '../../smoke/'].flatMap(dir =>
      readdirSync(new URL(dir, import.meta.url)).filter(name => name.endsWith('.spec.ts')));
    const summaries = await page.getByTestId('spec').locator('summary').allTextContents();
    expect(summaries.sort()).toEqual([...sources, 'portfolio-pages.ts'].sort());
    const browserSpec = byFragment(page, 'portfolio-ui');
    await browserSpec.getByText('shortlist.spec.ts', { exact: true }).click();
    await expect(browserSpec.getByRole('button', { name: 'Copy shortlist.spec.ts' })).toBeVisible();
    await expect(browserSpec.getByRole('code')).toContainText('a recruiter searches, filters and sends selected skills');
    await page.getByRole('link', { name: /Back to case studies/ }).click();
    await expect(page).toHaveURL('/case-studies#portfolio-case');
  });
});

test.describe('Python Speedrun', () => {
  // Third-party scripts are blocked on purpose, so the playground's missing-editor path runs.
  test.use({ failOnPageErrors: false });

  test('opens from the portfolio and serves its lessons without any third-party service', async ({ page, request }) => {
    await page.route(/^https:\/\//, (route) => route.abort());
    await page.goto('/case-studies');
    await page.getByRole('link', { name: 'Open the playground' }).click();
    await expect(page).toHaveURL('/python-speedrun/');
    await expect(page).toHaveTitle('Python Speedrun | Python and pytest Playground');

    const lessons = await request.get('/python-speedrun/data.js');
    expect(lessons.ok()).toBe(true);
    expect(await lessons.text()).toContain('Your first tests');
    const wheels = await request.head('/python-speedrun/pytest-wheels.js');
    expect(wheels.ok()).toBe(true);
    expect(wheels.headers()['content-type']).toContain('text/javascript');

    await page.getByRole('link', { name: /Back to Anna’s portfolio/ }).click();
    await expect(page).toHaveURL('/case-studies#python-case');
  });
});
