import { expect, test as base } from '@playwright/test';
import { PortfolioLayout, ShortlistDialog, SkillsPage } from './portfolio-pages';
import { Trailhead } from './trailhead-pages';

type Fixtures = {
  trailhead: Trailhead;
  layout: PortfolioLayout;
  skills: SkillsPage;
  shortlist: ShortlistDialog;
  /** Set to false with test.use() when a test provokes errors on purpose. */
  failOnPageErrors: boolean;
  pageErrorGuard: void;
};

export const test = base.extend<Fixtures>({
  trailhead: async ({ page }, use) => use(new Trailhead(page)),
  layout: async ({ page }, use) => use(new PortfolioLayout(page)),
  skills: async ({ page }, use) => use(new SkillsPage(page)),
  shortlist: async ({ page }, use) => use(new ShortlistDialog(page)),

  failOnPageErrors: [true, { option: true }],
  // Every browser test fails on an uncaught exception in the page, even if its assertions pass.
  pageErrorGuard: [async ({ page, failOnPageErrors }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use();
    if (failOnPageErrors) expect(errors, 'uncaught errors in the page').toEqual([]);
  }, { auto: true }]
});

export { expect };
