import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';

async function compileTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  return ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext
    },
    fileName: path
  }).outputText;
}

const publicFiles = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8'],
  ['app.js', 'text/javascript; charset=utf-8'],
  ['portfolio.css', 'text/css; charset=utf-8'],
  ['portfolio.js', 'text/javascript; charset=utf-8'],
  ['favicon.svg', 'image/svg+xml'],
  ['portfolio-social.jpg', 'image/jpeg'],
  ['speedrun-python.jpg', 'image/jpeg'],
  ['speedrun-pytest.jpg', 'image/jpeg'],
  ['python-speedrun/index.html', 'text/html; charset=utf-8'],
  ['python-speedrun/data.js', 'text/javascript; charset=utf-8'],
  ['python-speedrun/pytest-wheels.js', 'text/javascript; charset=utf-8'],
  ['anna-portrait.webp', 'image/webp'],
  ['cv/Anna_Sevelova_CV_EN.pdf', 'application/pdf'],
  ['cv/Anna_Sevelova_CV_CZ.pdf', 'application/pdf']
]);

const catalog = JSON.parse(await readFile(new URL('../server/portfolio-skills.json', import.meta.url), 'utf8'));
const assets = await Promise.all([...publicFiles].map(async ([name, type]) => {
  const binary = type.startsWith('image/') || type === 'application/pdf';
  const source = name === 'portfolio.js'
    ? [await compileTypeScript('../public/shortlist-humour.ts'), await compileTypeScript('../public/portfolio.ts')].join('\n')
    : await readFile(new URL(`../public/${name}`, import.meta.url), binary ? 'base64' : 'utf8');
  const body = name === 'portfolio.js' ? `const catalog = ${JSON.stringify(catalog)};\n${source}` : source;
  return [`/${name}`, { type, body, binary }];
}));
const portfolio = await readFile(new URL('../public/portfolio.html', import.meta.url), 'utf8');
const trailheadSpecs = [
  ['Browser tests', 'browser-booking', 'reservations.spec.ts', 'Books the last spots, checks persistence after reload, and verifies that cancellation restores availability.', '/case-studies/trailhead/booking.spec.ts'],
  ['Browser tests', 'browser-navigation', 'navigation.spec.ts', 'Checks responsive navigation, keyboard dismissal, and scroll locking.'],
  ['Browser tests', 'browser-accessibility', 'accessibility.spec.ts', 'Runs axe checks and verifies keyboard focus when opening and closing a booking dialog.'],
  ['API tests', 'api-booking', 'reservations-api.spec.ts', 'Sends simultaneous reservations and checks that inventory is shared, bookings are isolated, and cancellation releases spots.', '/case-studies/trailhead/reservations-api.spec.ts'],
  ['API tests', 'api-catalogue', 'hikes-api.spec.ts', 'Checks hike summaries, itinerary details, and error responses for missing routes and unsupported methods.']
];
const portfolioSpecs = [
  ['Browser tests', 'portfolio-ui', 'portfolio.spec.ts', 'Covers the shortlist and checkout journey, email fallback, accessibility checks, and navigation between portfolio pages.'],
  ['API tests', 'portfolio-catalogue', 'portfolio-catalog-api.spec.ts', 'Checks catalogue filters, individual skill responses, and whether preset bundles reference valid skills.'],
  ['API tests', 'portfolio-contact', 'portfolio-contact-api.spec.ts', 'Checks that the contact endpoint accepts valid inquiries and rejects unknown skills, invalid quantities, and cross-origin requests.']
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
  for (const [group, id, filename, summary, legacyPath] of specs) {
    const source = await readFile(new URL(`../tests/${filename}`, import.meta.url), 'utf8');
    if (legacyPath) assets.push([legacyPath, { type: 'text/plain; charset=utf-8', body: source }]);
    const entries = specGroups.get(group) ?? [];
    entries.push(`<details id="${id}" data-spec>
    <summary>${filename}</summary>
    <div class="spec-content">
      <div class="spec-toolbar"><p>${summary}</p><button type="button" class="outline" data-copy-spec aria-label="Copy ${filename}">Copy</button></div>
      <pre tabindex="0" aria-label="${filename} source"><code>${highlightTypeScript(source)}</code></pre>
    </div>
  </details>`);
    specGroups.set(group, entries);
  }
  return [...specGroups].map(([group, entries]) =>
    `<section class="spec-group"><h2>${group}</h2>${entries.join('')}</section>`).join('');
}
const testShowcases = new Map([
  ['trailhead-tests', await buildTestShowcase(trailheadSpecs)],
  ['portfolio-tests', await buildTestShowcase(portfolioSpecs)]
]);

function pageMetadata(title, description) {
  const tags = [
    ['name', 'description', description],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:image', '__PORTFOLIO_SOCIAL_IMAGE__'],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', '__PORTFOLIO_SOCIAL_IMAGE__']
  ];
  return tags.map(([attribute, name, value]) => `<meta ${attribute}="${name}" content="${escapeHtml(value)}">`).join('\n  ');
}

const portfolioPages = [
  ['/', 'home', 'Anna Ševelová | QA Portfolio', 'Meet Anna Ševelová, a QA engineer who tests beyond the happy path. Explore her work or build a shortlist for your team.'],
  ['/about-me', 'about-me', 'About me | Anna Ševelová', 'Get to know Anna Ševelová and her approach to software quality, independent investigation, and testing beyond the happy path.'],
  ['/case-studies', 'case-studies', 'Case studies | Anna Ševelová', 'Try Trailhead and Python Speedrun, and see how Playwright tests the Trailhead booking flow and this portfolio’s interactive shortlist.'],
  ['/skills', 'skills', 'Skills | Anna Ševelová', 'Explore Anna’s skills in testing, automation, and QA strategy. Pick the skills your team needs and send Anna your shortlist.'],
  ['/experience', 'experience', 'Experience | Anna Ševelová', 'See Anna’s QA experience at NOTUM Technologies, from leading multilingual migrations to planning testing and mentoring junior QA.'],
  ['/case-studies/trailhead/tests', 'trailhead-tests', 'Trailhead Playwright tests | Anna Ševelová', 'Read and copy the Playwright browser and API specs behind the Trailhead booking demo.'],
  ['/case-studies/portfolio/tests', 'portfolio-tests', 'Portfolio Playwright tests | Anna Ševelová', 'Read the Playwright specs behind Anna’s portfolio, from the shortlist and checkout in the browser to the catalogue and contact APIs.'],
  [null, 'not-found', 'Off the happy path | Anna Ševelová', 'This portfolio page could not be found. Return home or explore Anna’s QA skills.']
].map(([path, page, title, description]) => [
  path,
  {
    type: 'text/html; charset=utf-8',
    body: portfolio
      .replace(/<!-- page:([a-z-]+) -->([\s\S]*?)<!-- endpage -->/g, (_, section, html) => section === page ? html : '')
      .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
      .replace('<!-- page-metadata -->', pageMetadata(title, description))
      .replace('<!-- test-showcase -->', () => testShowcases.get(page) ?? '')
      .replace(`data-route="${testShowcases.has(page) ? 'case-studies' : page}"`, 'aria-current="page"')
  }
]);
const hikes = JSON.parse(await readFile(new URL('../server/trips.json', import.meta.url), 'utf8'));
const reservations = await readFile(new URL('../server/reservations.js', import.meta.url), 'utf8');
const skillApi = await compileTypeScript('../server/portfolio-catalog.ts');
const contact = await compileTypeScript('../server/portfolio-contact.ts');
const worker = await readFile(new URL('../server/worker.js', import.meta.url), 'utf8');
const output = new URL('../dist/', import.meta.url);
await Promise.all(['server/', '.openai/'].map((dir) => mkdir(new URL(dir, output), { recursive: true })));
await Promise.all([
  copyFile(new URL('../.openai/hosting.json', import.meta.url), new URL('.openai/hosting.json', output)),
  writeFile(new URL('server/index.js', output), [
    `const portfolioPages = new Map(${JSON.stringify(portfolioPages)});`,
    `const assets = new Map(${JSON.stringify(assets)});`,
    `const hikes = ${JSON.stringify(hikes)};`,
    `const portfolioCatalogue = ${JSON.stringify(catalog)};`,
    skillApi,
    reservations,
    contact,
    worker
  ].join('\n'))
]);
