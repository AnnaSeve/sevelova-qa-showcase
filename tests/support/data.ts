// Shared test data. Change a value here, not in every spec.

export const siteOrigin = 'https://sevelova.dev';

export const portfolioRoutes = ['/', '/about-me', '/skills', '/experience', '/case-studies'] as const;
export const sitemapRoutes = [
  '/', '/about-me', '/case-studies', '/skills', '/experience', '/case-studies/trailhead/tests', '/case-studies/portfolio/tests',
  '/trailhead', '/trailhead/about', '/trailhead/contact', '/hikes/cedar', '/hikes/ember', '/hikes/granite', '/python-speedrun/'
] as const;

export const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** localStorage key the portfolio uses for the shortlist. */
export const shortlistStorageKey = 'anna.shortlist.v1';

export const recruiter = { name: 'Alex Recruiter', email: 'alex@example.com' } as const;

export const contactEmail = 'sevelova.an@gmail.com';
export const linkedInUrl = 'https://www.linkedin.com/in/anna-sevelova/';

/** The public Trailhead demo account, shown on the sign-in dialog. */
export const demoAccount = { email: 'guest@trailhead.example', password: 'TrailheadDemo!' } as const;

export const hikes = {
  cedar: 'Cedar Valley Loop',
  ember: 'Ember Ridge Traverse',
  granite: 'Granite Peak Ascent'
} as const;
