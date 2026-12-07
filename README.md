# Anna Ševelová · QA Portfolio

The portfolio has five pages: Home at `/`, About me at `/about-me`, the skills catalogue at `/skills`, client projects at `/experience`, and portfolio projects at `/case-studies`. Case Studies links to the Trailhead demo, its browser and API specs, and the in-app Python Speedrun at `/python-speedrun/`. The shortlist carries between pages. Quantities from 1 to 5 indicate interest and stay with each competency; checkout counts unique competencies and includes their quantities in the inquiry. Featured work links open individual projects, and project skill chips open individual catalogue cards. Visitors can search five categories, shortlist items, and send a message with their selections and a note about the role. The portfolio includes selected experience from Anna’s CV and a portrait. The shortlist stays in the browser. Checkout sends through the server when email delivery is configured and offers an email draft if delivery is unavailable.

![Anna’s QA portfolio and shortlist shelf](docs/portfolio-preview.png)

The portfolio browser code and contact endpoint are written in TypeScript. Run `pnpm run typecheck` for strict checking. The build emits JavaScript for the browser and the Worker.

## Repository map

| Path | What you’ll find |
| --- | --- |
| `public/` | Portfolio and Trailhead views, styles, browser code, and public assets |
| `public/python-speedrun/` | The Python and pytest playground |
| `server/` | Worker routes, catalogue and contact handlers, and Trailhead reservations |
| `scripts/` | The esbuild pipeline and local Worker server |
| `drizzle/` | SQLite and D1 schema migrations |
| `tests/portfolio/`, `tests/trailhead/` | Playwright specs by app |
| `tests/support/` | Shared fixtures, page objects, helpers, test data, and the in-process Worker harness |
| `branding/`, `docs/` | Brand source files and documentation assets |

## Portfolio catalogue API

`GET /api/portfolio/skills` supports optional `category` and `q` filters. `GET /api/portfolio/skills/:id` returns a single skill. `GET /api/portfolio/presets` powers the shortlist starters on Skills. A starter adds the missing skills to the saved shortlist and leaves existing selections in place.

## CV and LinkedIn banner

The CV is generated from `branding/cv/build-cv.mjs` in English and Czech. Run `node branding/cv/build-cv.mjs` to rebuild both A4 PDFs; the script also copies them to `public/cv/`, which the About page offers as downloads. The LinkedIn banner source and PNG live in `branding/`. Both builds load fonts from Google Fonts, so they need internet access.

## Python Speedrun

The playground at `/python-speedrun/` serves the original lessons and pytest exercises from the portfolio. It runs Python in the browser with Pyodide 0.26.4 and saves progress in browser storage. The first load requires internet access for Pyodide and CodeMirror. Python executes in a dedicated browser worker with a restrictive Content Security Policy on its script response. Keep that route inside the Worker when changing the static asset configuration. The HTML pages enforce framing protection and carry a separate report-only resource policy.

## Direct portfolio email

Set `RESEND_API_KEY` and `PORTFOLIO_FROM_EMAIL` as server-side environment variables. Use a sender permitted by the Resend account. The Worker sends a plain-text message to Anna’s fixed email address and sets Reply-To to the visitor’s address. Playwright uses a local test delivery adapter and sends no actual email.

## Trailhead case study

Trailhead is a fictional guided-hike booking app with a Playwright suite for the customer journey. The main scenario follows a guest who books the last available spots, reloads the page, and cancels the reservation. It checks the receipt, persisted state, and restored capacity.

![Trailhead desktop preview showing the hike catalog and filters](docs/trailhead-preview.png)

## Try the demo

Open `/trailhead`, search for **ridge**, and choose **View itinerary** on **Ember Ridge Traverse**. Its dedicated page at `/hikes/ember` shows the route, packing guidance, and a booking panel. Reserve four spots with a fictional name. The total is **€152**. Close the receipt to see the sold-out state. Open **My reservations** to cancel and make the trip bookable again.

To try the optional sign-in, use **guest@trailhead.example** and **TrailheadDemo!**. The server keeps the demo session in an HTTP-only browser cookie. Guest and signed-in histories are separate within each browser. The public demo credentials grant access only to that browser’s demo account.

The shared navigation links to About and Contact and switches to a hamburger menu at narrower widths. The Contact form validates sample input and confirms submission in the browser.

The app serves hikes, reservations, and demo sessions through an HTTP API. SQLite stores local reservations and D1 stores hosted reservations. Availability is shared and the server validates group size, sets the price, and prevents overbooking. Earlier browser-only reservations are separate from the server database.

## Run locally

Requires Node.js 22.13 or later and pnpm 10.34.6. The local database file, `trailhead.sqlite`, is created automatically. Playwright uses an isolated in-memory database.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm start
```

Open the [portfolio](http://127.0.0.1:4173/) or [Trailhead case study](http://127.0.0.1:4173/trailhead). Stop the preview server before running the suite. The test runner starts and stops its own server on that port.

```sh
pnpm run check     # Lint, build, typecheck, then the full suite (what CI runs)
pnpm test          # Run the full suite
pnpm run test:api  # Only API and unit specs, no browser
pnpm run test:ui   # Explore the suite interactively
pnpm run report    # Open the latest HTML report
pnpm run lint:fix  # Fix what ESLint can fix on its own
```

## HTTP API

The same Worker serves the web app and the API locally and on the hosted demo.

| Endpoint | Response |
| --- | --- |
| `GET /api/hikes` | Hike summaries with difficulty, distance, price in EUR, and initial capacity |
| `GET /api/hikes/:id` | One hike with duration, packing guidance, and ordered itinerary stops |
| `HEAD` on either endpoint | The corresponding status and headers with an empty body |

Unknown hikes return JSON with HTTP 404. Unsupported methods return HTTP 405 and an `Allow` header. `capacity` is the starting value. `available` is the remaining inventory after server bookings.

| Endpoint | Response |
| --- | --- |
| `GET /api/session` | Creates or resumes a browser session |
| `POST /api/session` and `DELETE /api/session` | Sign in with the demo account or sign out |
| `GET /api/reservations` | Lists reservations in the current session mode |
| `POST /api/reservations` | Creates a booking or returns 409 when there are too few spots |
| `DELETE /api/reservations/:id` | Cancels an owned booking and releases its spots |

```sh
# With pnpm start running
curl http://127.0.0.1:4173/api/hikes/ember

# With the preview server stopped
pnpm test tests/trailhead/hikes-api.spec.ts tests/trailhead/reservations-api.spec.ts
```

## What the suite covers

| Risk | Checks | Spec |
| --- | --- | --- |
| The portfolio loses selections or prepares the wrong message | Filters, persistence, removal, checkout, encoded email draft, axe, and phone layout | [Shortlist](tests/portfolio/shortlist.spec.ts), [Mobile](tests/portfolio/mobile.spec.ts) |
| A reservation has the wrong total, is lost on reload, or leaves inventory stuck | Exact receipt and total, sold-out transition, reload, cancellation, and restored capacity | [Reservations](tests/trailhead/reservations.spec.ts) |
| Invalid input creates a reservation | Empty, fractional, zero, and over-capacity group sizes, plus whitespace-only guest names | [Reservations](tests/trailhead/reservations.spec.ts) |
| Users cannot find a trip or recover from an outage | Combined filters, empty state, reset, sold-out action, and a one-time HTTP 503 followed by a real retry | [Catalog](tests/trailhead/catalog.spec.ts) |
| The itinerary is unavailable or does not match the hike being booked | Dedicated URLs, browser back, route and packing sections, booking handoff, HTTP 404, recovery from HTTP 503, and mobile layout | [Itinerary](tests/trailhead/itinerary.spec.ts) |
| The catalog API breaks its consumers | Direct HTTP checks with Playwright’s request fixture for JSON payloads, ordered itinerary data, 404, 405, and HEAD | [Hike API](tests/trailhead/hikes-api.spec.ts) |
| Visitors get lost between pages or cannot recover from invalid contact details | Navbar and footer navigation, current-page indication, invalid email handling, and demo submission | [Site pages](tests/trailhead/site-pages.spec.ts) |
| Navigation fails at the mobile breakpoint | Desktop alignment, visibility just below and above the breakpoint, modal focus and Escape, backdrop dismissal, scroll lock and release, and mobile tap-through | [Trailhead navigation](tests/trailhead/navigation.spec.ts), [Portfolio navigation](tests/portfolio/navigation.spec.ts), [Mobile](tests/trailhead/mobile.spec.ts) |
| Two visitors book the same spots or access each other’s reservations | Concurrent booking, visitor isolation, retry, server pricing, and cancellation | [Reservation API](tests/trailhead/reservations-api.spec.ts) |
| A keyboard user loses their place | Focus enters the dialog, Escape dismisses it, and focus returns to the trigger | [Accessibility](tests/trailhead/accessibility.spec.ts) |
| Common accessibility issues go undetected | axe scans every portfolio page (light and dark), the shortlist and checkout, the catalog, and the booking and sign-in dialogs against selected WCAG A/AA rules. Heading outlines are checked too. | [Portfolio](tests/portfolio/accessibility.spec.ts), [Trailhead](tests/trailhead/accessibility.spec.ts) |
| Sign-in errors block recovery or sign-out leaves account history visible | Wrong password and retry, session across reload, sign-out, and the guest view after sign-out | [Sign-in](tests/trailhead/login.spec.ts) |
| The core journey breaks on narrow screens | Pixel 7 emulation checks horizontal overflow, filtering, and tap-to-confirm | [Trailhead](tests/trailhead/mobile.spec.ts), [Portfolio](tests/portfolio/mobile.spec.ts) |
| An attacker injects script, frames the site or downgrades to HTTP | The full CSP is enforced, and a browser spec visits every public page and fails on any violation. HSTS, nosniff and frame headers on pages, files and APIs | [Site integrity](tests/portfolio/site-integrity.spec.ts), [Security headers](tests/portfolio/security-headers.spec.ts) |
| Links rot or the same page lives at several URLs | A crawler follows every internal link from every public page; trailing slashes and `/index.html` redirect to one preferred URL | [Site integrity](tests/portfolio/site-integrity.spec.ts), [Routing](tests/portfolio/routing-api.spec.ts) |
| Search engines and social cards get the wrong page | Sitemap, robots, canonical URLs, distinct descriptions, structured data, favicons, font caching | [SEO](tests/portfolio/seo.spec.ts) |
| The contact form or the demo can be abused | Per-sender and site-wide contact limits under concurrency, and demo bookings that expire after an hour, run against the Worker in-process with a controllable clock | [Contact quota](tests/portfolio/contact-quota.unit.spec.ts), [Booking expiry](tests/trailhead/reservation-expiry.unit.spec.ts), [Visitors](tests/trailhead/visitors.unit.spec.ts) |

### How the suite is built

- **One fixture file.** Browser specs import `test` and `expect` from [`tests/support/fixtures.ts`](tests/support/fixtures.ts). It provides the page objects for [the portfolio](tests/support/portfolio-pages.ts) and [Trailhead](tests/support/trailhead-pages.ts), and fails any test whose page throws an uncaught error. API and unit specs use plain `@playwright/test`, so they never start a browser.
- **Locators, in order of preference:** role and accessible name, then label or text, then `data-testid` for elements without a meaningful role (the shortlist dialog, whose name changes, and the decorative toast). CSS appears only in [`helpers.ts`](tests/support/helpers.ts), for the document head and for URL fragments, which are a public contract.
- **Web-first assertions.** No fixed waits; values that aren't on a locator are polled with `expect.poll`. Layout checks compare elements to each other, not to hard-coded pixels.
- **Shared data** lives in [`data.ts`](tests/support/data.ts): routes, the demo account, the storage key, WCAG tags.
- **Projects:** `api` (no browser), `desktop`, and `mobile` (Pixel 7), defined in [`playwright.config.ts`](playwright.config.ts). CI retries twice so flaky tests show up as flaky in the report instead of failing silently or randomly.
- **Lint and types:** ESLint with `eslint-plugin-playwright` catches missing awaits, raw CSS locators, non-retrying assertions and fixed waits. `tsc` checks the specs too.

[GitHub Actions](.github/workflows/playwright.yml) runs lint, typecheck, both builds and the suite on pushes and pull requests. The HTML report includes traces and screenshots for failures that reach the browser.

## Exploratory testing

- Use VoiceOver or NVDA to check announcements for filter results, invalid fields, and confirmation. Automated axe scans cover only the selected rules.
- Check zoom, touch ergonomics, and native form behavior on a physical phone and another browser engine.
- Open two browser profiles, make a reservation in one, and reload the hike page in the other to see the updated availability.

## Share with a reviewer

The standard `pnpm run build` emits a self-contained Worker at `dist/server/index.js` for the local server and Sites. The Wrangler configuration runs `pnpm run build:cloudflare` instead, which emits the Worker and a separate static asset directory under `dist/cloudflare/`. Apply the SQL migrations in `drizzle/` to the target database before deploying either build.

Share the demo URL and repository together so a reviewer can try the flow and inspect the tests and CI report.

### Production releases

Run `./scripts/release.sh` with GitHub and Cloudflare access. It waits for the push checks on GitHub main, clones that revision into a temporary directory, applies D1 migrations, and records the commit and CI run in the Worker deployment message. Production HSTS follows the current zone policy of 30 days for the requested host. Trailhead sessions last 24 hours; the hourly maintenance job removes expired sessions and bookings.

The deploy job runs after both quality jobs pass on a push to main. Configure the GitHub production environment with the CLOUDFLARE_API_TOKEN secret and the CLOUDFLARE_ACCOUNT_ID variable. After deployment, Playwright visits Home and Skills and reads the hike catalogue. The production-smoke-report artifact contains the results. A failed smoke check marks the workflow failed after publication.
