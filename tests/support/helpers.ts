import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';
import { wcagTags } from './data';

/** Resolves once every finite animation and transition on the page has finished (or was cancelled). */
export async function waitForAnimations(page: Page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations()
    .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
    .map((animation) => animation.finished)));
}

/** Runs axe on what visitors see once animations settle, not on a frame mid-transition. */
export async function expectNoA11yViolations(page: Page) {
  await waitForAnimations(page);
  const { violations } = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  expect(violations).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
}

/** Returns the box of a visible element, failing with a clear message instead of a null check. */
export async function boxOf(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator} has no bounding box`);
  return box;
}

// Selectors below read the document head or deep-link targets. They have no role or label,
// and their ids and attributes are a public contract (URLs and SEO), so CSS is the right tool here.

/** A section addressed by its URL fragment, such as /case-studies/trailhead/tests#browser-booking. */
export function byFragment(page: Page, id: string) {
  return page.locator(`[id="${id}"]`);
}

export function metaTag(page: Page, key: string) {
  const attribute = key.startsWith('og:') ? 'property' : 'name';
  return page.locator(`meta[${attribute}="${key}"]`);
}

export async function structuredData(page: Page) {
  // eslint-disable-next-line playwright/no-raw-locators -- JSON-LD has no role.
  const text = await page.locator('script[type="application/ld+json"]').textContent();
  return JSON.parse(text ?? 'null');
}

export function fontPreloads(page: Page) {
  // eslint-disable-next-line playwright/no-raw-locators -- <link> has no role.
  return page.locator('link[rel="preload"][as="font"]');
}

/** Heading levels and text in document order, including headings the a11y tree would skip. */
export function headingOutline(page: Page) {
  // eslint-disable-next-line playwright/no-raw-locators -- the outline is about raw markup, hidden headings included.
  return page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((elements) =>
    elements.map((element) => ({ level: element.tagName, text: element.textContent?.trim() ?? '' })));
}
