import { expect, test } from '../support/fixtures';
import { sitemapRoutes } from '../support/data';

test('no page triggers a content security policy violation', async ({ page }) => {
  await page.addInitScript(() => {
    const violations: string[] = [];
    Object.assign(window, { cspViolations: violations });
    document.addEventListener('securitypolicyviolation', (event) =>
      violations.push(`${event.effectiveDirective} blocked ${event.blockedURI}`));
  });
  for (const route of sitemapRoutes) {
    // goto waits for the load event, after which every resource the page needs has been requested.
    await page.goto(route);
    const violations = await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
    expect(violations, route).toEqual([]);
  }
});

test('every internal link on every public page leads somewhere that exists', async ({ page, request }) => {
  const targets = new Set<string>();
  for (const route of sitemapRoutes) {
    await page.goto(route);
    const origin = new URL(page.url()).origin;
    const hrefs = await page.getByRole('link').evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
    hrefs.map((href) => new URL(href)).filter((url) => url.origin === origin).forEach((url) => targets.add(url.pathname));
  }
  expect(targets.size).toBeGreaterThan(10);
  const statuses = await Promise.all([...targets].map(async (target) => `${target} → ${(await request.get(target)).status()}`));
  const broken = statuses.filter((status) => !status.endsWith('→ 200'));
  expect(broken).toEqual([]);
});
