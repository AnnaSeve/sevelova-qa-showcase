import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { build } from 'esbuild';
import { NodeHtmlMarkdown } from 'node-html-markdown';

const publicFiles = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8'],
  ['app.js', 'text/javascript; charset=utf-8'],
  ['portfolio.css', 'text/css; charset=utf-8'],
  ['favicon.svg', 'image/svg+xml'],
  ['favicon.ico', 'image/vnd.microsoft.icon'],
  ['robots.txt', 'text/plain; charset=utf-8'],
  ['portfolio-social.jpg', 'image/jpeg'],
  ['speedrun-python.webp', 'image/webp'],
  ['speedrun-pytest.webp', 'image/webp'],
  ['python-speedrun/index.html', 'text/html; charset=utf-8'],
  ['python-speedrun/playground.js', 'text/javascript; charset=utf-8'],
  ['python-speedrun/playground.css', 'text/css; charset=utf-8'],
  ['python-speedrun/runner.js', 'text/javascript; charset=utf-8'],
  ['python-speedrun/data.js', 'text/javascript; charset=utf-8'],
  ['python-speedrun/pytest-wheels.js', 'text/javascript; charset=utf-8'],
  ['anna-sevelova-with-geralt-blue-tongued-skink.webp', 'image/webp'],
  ['anna-sevelova-qa-engineer-portrait.webp', 'image/webp'],
  ['cv/Anna_Sevelova_CV_EN.pdf', 'application/pdf'],
  ['cv/Anna_Sevelova_CV_CZ.pdf', 'application/pdf'],
  ['.well-known/agent-skills/sevelova-portfolio-api/SKILL.md', 'text/markdown; charset=utf-8']
]);

const fontAssetTypes = new Map([
  ['css', 'text/css; charset=utf-8'],
  ['woff2', 'font/woff2'],
  ['txt', 'text/plain; charset=utf-8']
]);
for (const name of (await readdir(new URL('../public/fonts/', import.meta.url))).sort()) {
  const type = fontAssetTypes.get(name.split('.').at(-1));
  if (type) publicFiles.set(`fonts/${name}`, type);
}

const assets = await Promise.all([...publicFiles].map(async ([name, type]) => {
  const binary = type.startsWith('image/') || type === 'application/pdf' || type === 'font/woff2';
  const body = await readFile(new URL(`../public/${name}`, import.meta.url), binary ? 'base64' : 'utf8');
  return [`/${name}`, { type, body, binary }];
}));
const root = new URL('../', import.meta.url);
const bundleOptions = { absWorkingDir: fileURLToPath(root), bundle: true, format: 'esm', target: 'es2022' };
const browser = await build({ ...bundleOptions, entryPoints: ['public/portfolio.ts'], write: false });
assets.push(['/portfolio.js', { type: 'text/javascript; charset=utf-8', body: browser.outputFiles[0].text }]);
// Inline the small badge initializer immediately after its element so it needs no additional request.
const skillCatalogue = JSON.parse(await readFile(new URL('../server/portfolio-skills.json', import.meta.url), 'utf8'));
const validSkillIds = Object.values(skillCatalogue).flatMap((category) => category.map(([id]) => id));
const badgeBundle = await build({
  ...bundleOptions,
  format: 'iife',
  minify: true,
  write: false,
  stdin: {
    resolveDir: fileURLToPath(root),
    contents: `import { readSelection } from './public/shortlist-store.ts';
const selection = readSelection(new Set(${JSON.stringify(validSkillIds)}));
document.getElementById('cart-count').textContent = String(selection?.quantities.size ?? 0);`
  }
});
const badgeInitializer = badgeBundle.outputFiles[0].text.trim();
const badgeScriptHash = `'sha256-${createHash('sha256').update(badgeInitializer).digest('base64')}'`;
const portfolio = await readFile(new URL('../public/portfolio.html', import.meta.url), 'utf8');
const trailheadSpecs = [
  ['Browser tests', 'browser-booking', 'trailhead/reservations.spec.ts', 'Books the last spots, checks persistence after reload, and verifies that cancellation restores availability.', '/case-studies/trailhead/booking.spec.ts'],
  ['Browser tests', 'browser-navigation', 'trailhead/navigation.spec.ts', 'Checks responsive navigation, keyboard dismissal, and scroll locking.'],
  ['Browser tests', 'browser-accessibility', 'trailhead/accessibility.spec.ts', 'Runs axe checks and verifies keyboard focus when opening and closing a booking dialog.'],
  ['API tests', 'api-booking', 'trailhead/reservations-api.spec.ts', 'Sends simultaneous reservations and checks that inventory is shared, bookings are isolated, and cancellation releases spots.', '/case-studies/trailhead/reservations-api.spec.ts'],
  ['API tests', 'api-catalogue', 'trailhead/hikes-api.spec.ts', 'Checks hike summaries, itinerary details, and error responses for missing routes and unsupported methods.']
];
const portfolioSpecs = [
  ['Browser tests', 'portfolio-ui', 'portfolio/shortlist.spec.ts', 'Covers the recruiter journey from search to checkout, the email fallback, persistence across tabs and reloads, and shortlist feedback.'],
  ['Test support', 'portfolio-page-objects', 'support/portfolio-pages.ts', 'Shows the page objects and fixtures used to drive the skills catalogue, shortlist, and checkout.'],
  ['API tests', 'portfolio-catalogue', 'portfolio/portfolio-catalog-api.spec.ts', 'Checks catalogue filters, individual skill responses, and whether preset bundles reference valid skills.'],
  ['API tests', 'portfolio-contact', 'portfolio/portfolio-contact-api.spec.ts', 'Checks that the contact endpoint accepts valid inquiries and rejects unknown skills, invalid quantities, and cross-origin requests.']
];

const escapeHtml = (value) => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function highlightTypeScript(source) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, source);
  const kinds = ts.SyntaxKind;
  const tokens = [];
  for (let kind = scanner.scan(); kind !== kinds.EndOfFileToken; kind = scanner.scan()) {
    const token = escapeHtml(scanner.getTokenText());
    const tone = kind >= kinds.FirstKeyword && kind <= kinds.LastKeyword ? 'keyword'
      : kind === kinds.StringLiteral || kind === kinds.NoSubstitutionTemplateLiteral ? 'string'
      : kind === kinds.SingleLineCommentTrivia || kind === kinds.MultiLineCommentTrivia ? 'comment'
      : kind === kinds.NumericLiteral ? 'number' : '';
    tokens.push(tone ? `<span class="code-${tone}">${token}</span>` : token);
  }
  return tokens.join('');
}

async function buildTestShowcase(specs) {
  const specGroups = new Map();
  for (const [group, id, sourcePath, summary, legacyPath] of specs) {
    const filename = sourcePath.split('/').at(-1);
    const source = await readFile(new URL(`../tests/${sourcePath}`, import.meta.url), 'utf8');
    if (legacyPath) assets.push([legacyPath, { type: 'text/plain; charset=utf-8', body: source }]);
    const entries = specGroups.get(group) ?? [];
    entries.push(`<details id="${id}" data-spec data-testid="spec">
    <summary>${filename}</summary>
    <div class="spec-content">
      <div class="spec-toolbar"><p>${summary || escapeHtml(sourcePath)}</p><button type="button" class="outline" data-copy-spec aria-label="Copy ${filename}">Copy</button></div>
      <pre tabindex="0" aria-label="${filename} source"><code>${highlightTypeScript(source)}</code></pre>
    </div>
  </details>`);
    specGroups.set(group, entries);
  }
  return [...specGroups].map(([group, entries]) =>
    `<section class="spec-group"><h2>${group}</h2>${entries.join('')}</section>`).join('');
}
// One line for each spec that isn't curated above, shown next to its file on the test pages.
const specSummaries = {
  'trailhead/catalog.spec.ts': 'Combines search and difficulty filters, disables sold-out hikes, and recovers from a catalogue outage.',
  'trailhead/itinerary.spec.ts': 'Opens hike pages from the list and from direct links, and handles sold-out, failing, and unknown hikes.',
  'trailhead/login.spec.ts': 'Rejects a wrong password, then keeps account bookings across reloads and hides them after sign-out.',
  'trailhead/mobile.spec.ts': 'Books a hike on a phone and checks the hamburger menu, its backdrop, and focus return.',
  'trailhead/site-pages.spec.ts': 'Opens About and Contact, validates the contact form, and checks that contact links agree.',
  'trailhead/reservation-expiry.unit.spec.ts': 'Moves the clock forward to check that demo bookings release their spots after an hour.',
  'trailhead/visitors.unit.spec.ts': 'Checks that visits store nothing until a booking, that sessions rotate, and that cleanup and size limits work.',
  'portfolio/agent-discovery-api.spec.ts': 'Checks what agents can discover: the API catalog, Markdown versions of pages, the skills index and the AI catalog.',
  'portfolio/agent-tools.spec.ts': 'Checks the read-only WebMCP tools that the portfolio and Trailhead register for in-browser agents.',
  'portfolio/accessibility.spec.ts': 'Runs axe on every page and in dark mode, checks the heading outline, and moves focus to the field to fix.',
  'portfolio/contact-quota.unit.spec.ts': 'Checks the per-sender and site-wide contact limits, including under concurrent requests.',
  'portfolio/mobile.spec.ts': 'Checks that the shortlist, checkout, and every skill set fit a phone without sideways scrolling.',
  'portfolio/navigation.spec.ts': 'Checks the menu drawer breakpoint and that the header stays put between pages.',
  'portfolio/pages.spec.ts': 'Walks Home, About me, Experience, and Case studies, including the CV downloads and project accordions.',
  'portfolio/routing-api.spec.ts': 'Checks that unknown API paths answer 404 for every method.',
  'portfolio/security-headers.spec.ts': 'Checks the content security policy, HSTS, caching, and the Python runner’s own locked-down policy.',
  'portfolio/seo.spec.ts': 'Checks robots.txt, the sitemap, canonical URLs, social tags, and structured data.',
  'portfolio/site-integrity.spec.ts': 'Visits every public page to catch policy violations and broken internal links.',
  'portfolio/worker-routing.unit.spec.ts': 'Checks the www redirect, headers on static files, and the branded 404 for missing files.',
  'smoke/production.spec.ts': 'Runs after each deploy: opens Skills on the live site and reads hikes from the live database.'
};

function summaryFor(path) {
  if (!specSummaries[path]) throw new Error(`Add a one-line summary for ${path} to specSummaries in scripts/build.mjs`);
  return specSummaries[path];
}
// Keep existing deep links and descriptions while indexing every spec from source.
async function discoverSpecs(directory, curated = [], groupOverride) {
  const entries = [...curated];
  const known = new Set(entries.map((entry) => entry[2]));
  const files = await readdir(new URL(`../${directory}/`, import.meta.url), { recursive: true });
  for (const file of files.filter((name) => name.endsWith('.spec.ts')).sort()) {
    const path = `${directory}/${file}`.replace(/^tests\//, '');
    if (known.has(path)) continue;
    const type = file.endsWith('.unit.spec.ts') ? 'Unit tests' : file.endsWith('-api.spec.ts') ? 'API tests' : 'Browser tests';
    const group = groupOverride ?? type;
    entries.push([group, path.replace(/[^a-z0-9-]+/gi, '-'), path, summaryFor(path)]);
  }
  return entries;
}
const trailheadIndex = await discoverSpecs('tests/trailhead', trailheadSpecs);
const portfolioIndex = await discoverSpecs('tests/portfolio', portfolioSpecs);
const smokeIndex = await discoverSpecs('tests/smoke', [], 'Production smoke tests');
const testShowcases = new Map([
  ['trailhead-tests', await buildTestShowcase(trailheadIndex)],
  ['portfolio-tests', await buildTestShowcase([...portfolioIndex, ...trailheadIndex.map(([group, id, path, summary]) => [`Trailhead · ${group}`, id, path, summary]), ...smokeIndex])]
]);

function replaceOnce(text, pattern, replacement, label) {
  let matched = false;
  const result = text.replace(pattern, (...match) => {
    matched = true;
    return typeof replacement === 'function' ? replacement(...match) : replacement;
  });
  if (!matched) throw new Error(`Build: ${label} not found`);
  return result;
}

const siteUrl = (path) => new URL(path, 'https://sevelova.dev').href;
const socialImage = siteUrl('/portfolio-social.jpg');
const socialImageAlt = '“It should work.” What if it doesn’t? Anna Ševelová · QA portfolio.';
// Photographs of Anna. Filenames, alt text and dimensions match the <img> elements in portfolio.html.
const photos = {
  professional: {
    path: '/anna-sevelova-qa-engineer-portrait.webp',
    alt: 'Anna Ševelová, QA engineer, smiling with her arms folded.',
    page: '/about-me'
  },
  geralt: {
    path: '/anna-sevelova-with-geralt-blue-tongued-skink.webp',
    alt: 'Anna Ševelová, QA engineer, smiling with Geralt, her blue-tongued skink, on her arm.',
    page: '/'
  }
};
const portrait = {
  '@type': 'ImageObject',
  '@id': siteUrl('/#portrait'),
  url: siteUrl(photos.professional.path),
  contentUrl: siteUrl(photos.professional.path),
  width: 733,
  height: 1100,
  encodingFormat: 'image/webp',
  caption: photos.professional.alt
};
const person = {
  '@type': 'Person',
  '@id': siteUrl('/#person'),
  name: 'Anna Ševelová',
  alternateName: 'Anna Sevelova',
  givenName: 'Anna',
  familyName: 'Ševelová',
  jobTitle: 'QA Engineer',
  description: 'QA Engineer with over four years of experience in software quality, test automation, accessibility and technical SEO.',
  url: siteUrl('/'),
  image: portrait,
  sameAs: ['https://cz.linkedin.com/in/anna-sevelova', 'https://github.com/AnnaSeve', 'https://www.notum.tech/team/anna-sevelova'],
  worksFor: { '@type': 'Organization', name: 'NOTUM Technologies', url: 'https://www.notum.tech' },
  subjectOf: [{
    '@type': 'PodcastEpisode',
    name: 'Anna Ševelová: V testingu som sa našla',
    url: 'https://restarty.alica.dev/epizody/2023/anna-sevelova-v-testingu-som-sa-nasla/'
  }],
  knowsAbout: [
    'Software Quality Assurance', 'Test Automation', 'Playwright', 'Cypress', 'TypeScript',
    'JavaScript', 'API Testing', 'Web Accessibility', 'Technical SEO', 'Visual Regression Testing',
    'Exploratory Testing', 'Risk Analysis', 'CI/CD', 'Headless CMS', 'Strapi', 'Payload CMS',
    'Software Testing Strategy'
  ],
  knowsLanguage: ['cs', 'en', 'sk']
};
const website = {
  '@type': 'WebSite',
  '@id': siteUrl('/#website'),
  url: siteUrl('/'),
  name: 'Anna Ševelová',
  publisher: { '@id': person['@id'] }
};
const structuredData = new Map([
  ['/', {
    '@type': 'ProfilePage',
    '@id': siteUrl('/#profile'),
    url: siteUrl('/'),
    mainEntity: person,
    isPartOf: website
  }],
  ['/about-me', {
    '@type': 'ProfilePage',
    '@id': siteUrl('/about-me#profile'),
    url: siteUrl('/about-me'),
    isPartOf: { '@id': siteUrl('/#website') },
    primaryImageOfPage: { '@id': portrait['@id'] },
    mainEntity: person
  }]
]);

function pageMetadata(title, description, path) {
  const preferredUrl = path ? siteUrl(path) : undefined;
  const tags = [
    ['name', 'description', description],
    ['property', 'og:type', path === '/about-me' ? 'profile' : 'website'],
    ['property', 'og:site_name', 'Anna Ševelová'],
    ['property', 'og:locale', 'en_GB'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:image', socialImage],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', socialImageAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', socialImage],
    ['name', 'twitter:image:alt', socialImageAlt]
  ];
  if (preferredUrl) tags.push(['property', 'og:url', preferredUrl]);
  const markup = tags.map(([attribute, name, value]) => `<meta ${attribute}="${name}" content="${escapeHtml(value)}">`);
  if (preferredUrl) markup.push(`<link rel="canonical" href="${escapeHtml(preferredUrl)}">`);
  const schema = structuredData.get(path);
  if (schema) {
    const json = JSON.stringify({ '@context': 'https://schema.org', ...schema }).replaceAll('<', '\\u003c');
    markup.push(`<script type="application/ld+json">${json}</script>`);
  }
  return markup.join('\n  ');
}

const indexablePortfolioPages = [
  ['/', 'home', 'Anna Ševelová | QA Engineer and Test Automation Portfolio', 'Meet Anna Ševelová, a QA engineer who tests beyond the happy path. Explore her work or build a shortlist for your team.'],
  ['/about-me', 'about-me', 'About me | Anna Ševelová, QA Engineer', 'Get to know Anna Ševelová and her approach to software quality, independent investigation, and testing beyond the happy path.'],
  ['/case-studies', 'case-studies', 'Case studies | Anna Ševelová', 'Try Trailhead and Python Speedrun, and see how Playwright tests the Trailhead booking flow and this portfolio’s interactive shortlist.'],
  ['/skills', 'skills', 'QA and Test Automation Skills | Anna Ševelová', 'Explore Anna’s skills in testing, automation, and QA strategy. Pick the skills your team needs and send Anna your shortlist.'],
  ['/experience', 'experience', 'QA Experience and Client Projects | Anna Ševelová', 'See Anna’s QA experience at NOTUM Technologies, from leading multilingual migrations to planning testing and mentoring junior QA.']
];
const demos = [
  ['/trailhead', '/index.html', 'Trailhead | Guided Hikes', 'Try Anna Ševelová’s Trailhead QA demo. Browse fictional hikes, book the last spots, and cancel a reservation to restore availability.'],
  ['/python-speedrun/', '/python-speedrun/index.html', 'Python Speedrun | Python and pytest Playground', 'Practise Python and pytest in your browser with short exercises and instant feedback. Write your own tests and see whether they catch deliberately introduced bugs.'],
  ['/trailhead/about', '/index.html', 'About Trailhead | Guided Hike Booking Demo', 'Learn what Trailhead does and how its fictional hikes and reservations provide a working example for browser, accessibility, and API testing.'],
  ['/trailhead/contact', '/index.html', 'Contact Trailhead | Guided Hike Booking Demo', 'Open the Trailhead contact page for information about the fictional guided hike booking app and its role in Anna Ševelová’s QA portfolio.']
];
const trips = JSON.parse(await readFile(new URL('../server/trips.json', import.meta.url), 'utf8'));
// Each hike page is a real, shareable URL, so it gets its own title, description and canonical link.
for (const trip of trips) {
  demos.push([`/hikes/${trip.id}`, '/index.html', `${trip.name} | Trailhead`, `${trip.description} A fictional guided hike in Anna Ševelová’s Trailhead QA demo.`]);
}
const sitemapRoutes = [
  ...indexablePortfolioPages.map(([route]) => route), '/case-studies/trailhead/tests', '/case-studies/portfolio/tests',
  '/trailhead', '/trailhead/about', '/trailhead/contact', ...trips.map((trip) => `/hikes/${trip.id}`), '/python-speedrun/'
];
const sitemapImages = (route) => Object.values(photos).filter((photo) => photo.page === route)
  .map((photo) => `<image:image><image:loc>${escapeHtml(siteUrl(photo.path))}</image:loc></image:image>`).join('');
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...sitemapRoutes.map((route) => `  <url><loc>${escapeHtml(siteUrl(route))}</loc>${sitemapImages(route)}</url>`),
  '</urlset>',
  ''
].join('\n');
assets.push(['/sitemap.xml', { type: 'application/xml; charset=utf-8', body: sitemap }]);

const portfolioPages = [
  ...indexablePortfolioPages,
  ['/case-studies/trailhead/tests', 'trailhead-tests', 'Trailhead Playwright tests | Anna Ševelová', 'Read and copy the Playwright browser and API tests behind Trailhead. See how the tests cover concurrent bookings, cancellations, navigation, and accessibility.'],
  ['/case-studies/portfolio/tests', 'portfolio-tests', 'Portfolio Playwright tests | Anna Ševelová', 'Read the Playwright specs behind Anna’s portfolio, from the shortlist and checkout in the browser to the catalogue and contact APIs.'],
  [null, 'not-found', 'Off the happy path | Anna Ševelová', 'This portfolio page could not be found. Return home or explore Anna’s QA skills.']
].map(([path, page, title, description]) => [
  path,
  {
    type: 'text/html; charset=utf-8',
    badgeScriptHash,
    body: portfolio
      .replace(/<!-- page:([a-z-]+) -->([\s\S]*?)<!-- endpage -->/g, (_, section, html) => section === page ? html : '')
      .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
      .replace('<!-- page-metadata -->', () => pageMetadata(title, description, path))
      .replace('<!-- shortlist-badge -->', () => `<script>${badgeInitializer}</script>`)
      .replace('<!-- test-showcase -->', () => testShowcases.get(page) ?? '')
      .replace(`data-route="${testShowcases.has(page) ? 'case-studies' : page}"`, 'aria-current="page"')
  }
]);
for (const [path, assetPath, title, description] of demos) {
  const asset = assets.find(([assetUrl]) => assetUrl === assetPath)[1];
  const titled = replaceOnce(asset.body, /<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`, `<title> in ${assetPath}`);
  const body = replaceOnce(titled, /<meta name="description" content="[^"]*">/, () => pageMetadata(title, description, path), `description in ${assetPath}`);
  if (assetPath === '/index.html') {
    // Hike itineraries and Trailhead info pages share index.html and must keep their own URLs.
    portfolioPages.push([path, { ...asset, body }]);
  } else {
    asset.body = body;
  }
}

// Markdown for agents: a client that asks for text/markdown gets the page's main content as Markdown.
// Interactive and decorative parts (buttons, dialogs, drawings, live status text) are left out.
const notForReaders = ({ node }) => node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true' ||
  node.getAttribute('role') === 'status' || node.classList.contains('banner-receipt') ? { ignore: true } : {};
const markdownConverter = new NodeHtmlMarkdown(
  { ignore: ['svg', 'button', 'dialog', 'noscript', 'form', 'label', 'script', 'style'], bulletMarker: '-' },
  Object.fromEntries(['div', 'p', 'span', 'dl', 'section'].map((tag) => [tag, notForReaders]))
);
const decodeHtml = (value) => value.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[name]);
const categoryNames = new Map(Array.from(portfolio.matchAll(/data-filter="([a-z]+)"[^>]*>([^<]+)</g), ([, id, name]) => [id, decodeHtml(name)]));
// The skill cards are drawn in the browser, so the Skills page lists the catalogue from its source instead.
const skillCatalogueMarkdown = () => ['## Skills catalogue', ...Object.entries(skillCatalogue).map(([category, skills]) => {
  const heading = categoryNames.get(category);
  if (!heading) throw new Error(`Build: no filter button for skill category ${category}`);
  return `### ${heading}\n\n${skills.map(([, name, description]) => `- **${name}**: ${description}`).join('\n')}`;
})].join('\n\n');
for (const [path, , title, description] of indexablePortfolioPages) {
  const page = portfolioPages.find(([pagePath]) => pagePath === path)[1];
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(page.body)?.[1];
  if (!main) throw new Error(`Build: <main> not found in ${path}`);
  const content = markdownConverter.translate(main) + (path === '/skills' ? `\n\n${skillCatalogueMarkdown()}` : '');
  page.markdown = ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `url: ${siteUrl(path)}`, '---', '', content.trim(), ''].join('\n');
}

// Agent discovery documents under /.well-known/. They describe only the public APIs that exist.
const repositoryDocs = 'https://github.com/AnnaSeve/sevelova-qa-showcase#api-and-email';
const apiCatalogUrl = siteUrl('/.well-known/api-catalog');
const apis = [siteUrl('/api/portfolio/skills'), siteUrl('/api/portfolio/presets'), siteUrl('/api/hikes')];
const apiCatalog = {
  linkset: [
    { anchor: apiCatalogUrl, item: apis.map((href) => ({ href, type: 'application/json' })) },
    ...apis.map((anchor) => ({ anchor, 'service-doc': [{ href: repositoryDocs, type: 'text/html' }] }))
  ]
};
assets.push(['/.well-known/api-catalog', {
  type: 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  body: `${JSON.stringify(apiCatalog, null, 2)}\n`
}]);
const skillPath = '/.well-known/agent-skills/sevelova-portfolio-api/SKILL.md';
const skillSource = assets.find(([path]) => path === skillPath)[1].body;
const skillDescription = /^description: (.+)$/m.exec(skillSource)?.[1];
if (!skillDescription) throw new Error(`Build: description not found in ${skillPath}`);
assets.push(['/.well-known/agent-skills/index.json', {
  type: 'application/json',
  body: `${JSON.stringify({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{
      name: 'sevelova-portfolio-api',
      type: 'skill-md',
      description: skillDescription,
      url: skillPath,
      digest: `sha256:${createHash('sha256').update(skillSource).digest('hex')}`
    }]
  }, null, 2)}\n`
}]);
assets.push(['/.well-known/ai-catalog.json', {
  type: 'application/json',
  body: `${JSON.stringify({
    specVersion: '1.0',
    host: { displayName: 'Anna Ševelová', identifier: siteUrl('/') },
    entries: [
      {
        identifier: 'urn:air:sevelova.dev:api:catalog',
        displayName: 'sevelova.dev public APIs',
        description: 'Read-only JSON APIs for Anna Ševelová’s QA skills catalogue, shortlist starters and the Trailhead demo hikes.',
        type: 'application/linkset+json',
        url: apiCatalogUrl,
        representativeQueries: ['What QA skills does Anna Ševelová have?', 'Does Anna have Playwright experience?', 'Which hikes does the Trailhead demo list?']
      },
      {
        identifier: 'urn:air:sevelova.dev:skill:sevelova-portfolio-api',
        displayName: 'Using the sevelova.dev APIs',
        description: skillDescription,
        type: 'text/markdown',
        url: siteUrl(skillPath),
        representativeQueries: ['How do I search Anna Ševelová’s skills?', 'How do I get a Trailhead hike itinerary?']
      }
    ]
  }, null, 2)}\n`
}]);

const cloudflare = process.argv.includes('--cloudflare');
// The Worker serves /.well-known/ itself so those files get their CORS and Link headers.
const canServeStatically = ([path, asset]) =>
  path !== '/python-speedrun/runner.js' && !path.startsWith('/.well-known/') && !asset.type.startsWith('text/html') &&
  (publicFiles.has(path.slice(1)) || path === '/portfolio.js');
const output = new URL('../dist/', import.meta.url);
if (cloudflare) {
  const directory = fileURLToPath(new URL('cloudflare/assets/', output));
  const staticAssets = assets.filter(canServeStatically);
  staticAssets.push(['/_headers', { body: '/*\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Content-Type-Options: nosniff\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n' }]);
  await rm(directory, { recursive: true, force: true });
  await Promise.all(staticAssets.map(async ([path, asset]) => {
    const file = join(directory, path.slice(1));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, asset.body, asset.binary ? 'base64' : 'utf8');
  }));
}
const workerAssets = cloudflare
  ? assets.filter((entry) => !canServeStatically(entry))
  : assets;
await Promise.all([
  build({
    ...bundleOptions,
    entryPoints: ['server/worker.js'],
    outfile: cloudflare ? 'dist/cloudflare/index.js' : 'dist/server/index.js',
    plugins: [{
      name: 'site-assets',
      setup(builder) {
        builder.onResolve({ filter: /^site:assets$/ }, () => ({ path: 'assets', namespace: 'site' }));
        builder.onLoad({ filter: /.*/, namespace: 'site' }, () => ({
          contents: `export const portfolioPages = new Map(${JSON.stringify(portfolioPages)});
export const assets = new Map(${JSON.stringify(workerAssets)});`,
          loader: 'js'
        }));
      }
    }]
  })
]);
