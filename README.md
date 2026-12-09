# Anna Ševelová · QA portfolio

[![Quality checks](https://github.com/AnnaSeve/sevelova-qa-showcase/actions/workflows/playwright.yml/badge.svg?branch=main)](https://github.com/AnnaSeve/sevelova-qa-showcase/actions/workflows/playwright.yml)

Since QA engineers don’t usually come with a product catalogue, I decided to make one. Pick the skills your team needs and let’s talk. [Visit the portfolio](https://sevelova.dev/)

[![Portfolio homepage with the heading “Beyond the happy path.”](docs/portfolio-preview.png)](https://sevelova.dev/)

## Explore the work

| Start here | What you can try |
| --- | --- |
| [Experience](https://sevelova.dev/experience) | Open a client project to read about my role, then follow a skill chip to the relevant catalogue card. |
| [Skills and checkout](https://sevelova.dev/skills) | Build your own shortlist or start with a QA task. Quantities from 1 to 5 tell me which skills matter most. Checkout includes your selections in your message. |
| [Portfolio case study](https://sevelova.dev/case-studies/portfolio/tests) | Read the Playwright specs behind the site, including shortlist persistence, mobile navigation, accessibility and API behaviour. |
| [Trailhead](https://sevelova.dev/trailhead) | Book a fictional guided hike, reload to find the receipt in your reservations, then cancel to release the spots. [Read the browser and API tests](https://sevelova.dev/case-studies/trailhead/tests). |
| [Python Speedrun](https://sevelova.dev/python-speedrun/) | Run Python and practise pytest in the browser. Progress is saved on your device. The first visit downloads the browser runtime. |

[![Trailhead guided-hike demo with the heading “Take the scenic route.”](docs/trailhead-preview.png)](https://sevelova.dev/trailhead)

## Run locally

Use Node.js 22.13 or later and pnpm 10.34.6. From a fresh clone, run the following commands and open the [local portfolio](http://127.0.0.1:4173/).

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm start
```

The local server creates its SQLite database automatically. You can try Trailhead as a guest or sign in with the public demo account, `guest@trailhead.example` / `TrailheadDemo!`.

## Run the tests

Stop the local preview first. Playwright starts its own server on port 4173 with an in-memory database and a test email adapter. Install Chromium once with `pnpm exec playwright install chromium`.

| Command | What it runs |
| --- | --- |
| `pnpm run check` | Lint, local build, strict TypeScript checks and the full test suite |
| `pnpm test` | All Playwright projects |
| `pnpm run test:api` | HTTP API and in-process Worker specs |
| `pnpm run test:ui` | Interactive Playwright runner |
| `pnpm run report` | Latest local HTML report |

The desktop and mobile projects use Chromium, with Pixel 7 emulation for mobile. Browser specs share page objects and fixtures. API specs call the endpoints directly. For time-dependent rules such as booking expiry, the unit specs exercise the Worker with a controllable clock. [Playwright configuration](playwright.config.ts) · [Test fixtures](tests/support/fixtures.ts)

Three examples worth opening:

- Two visitors try to book the last spots. The reservation API tests check capacity, server-calculated prices and session isolation. [Reservation API spec](tests/trailhead/reservations-api.spec.ts)
- A visitor returns with a shortlist saved before skills were merged. The tests check that old links still open the right card and saved interest survives. [Shortlist spec](tests/portfolio/shortlist.spec.ts)
- A keyboard user opens checkout. The accessibility suite checks the portfolio and its dialogs with axe, including light and dark themes. [Portfolio accessibility spec](tests/portfolio/accessibility.spec.ts)

## Repository map

| Location | Contents |
| --- | --- |
| [public](public/) | Portfolio, Trailhead and Python Speedrun pages, browser code and assets |
| [server](server/) | Cloudflare Worker routes, skills catalogue, email handler, sessions and reservations |
| [drizzle](drizzle/) | Database migrations for local SQLite and hosted Cloudflare D1 |
| [scripts](scripts/) | Local server, builds and generation of the test showcases |
| [tests](tests/) | Portfolio and Trailhead specs, shared page objects, fixtures and Worker harness |
| [smoke](tests/smoke/) | Checks against the deployed site |
| [branding](branding/) | CV and LinkedIn banner sources. Rebuild the English and Czech PDFs with `node branding/cv/build-cv.mjs`. |

## API and email

The portfolio exposes its skills catalogue, individual skills and shortlist presets under `/api/portfolio/`. Search by name or description with the `q` parameter, or filter by `category`. [Try a catalogue search](https://sevelova.dev/api/portfolio/skills?q=playwright)

Shortlist selections live in browser storage. At checkout, `POST /api/portfolio/contact` sends the visitor’s message and selections to Anna. Direct delivery requires the server-side settings `RESEND_API_KEY` and `PORTFOLIO_FROM_EMAIL` and a sender authorised by Resend. If delivery is unavailable, the visitor can open an email draft.

Trailhead serves hike summaries and itineraries through `/api/hikes`, keeps track of the visitor through `/api/session`, and handles booking and cancellation through `/api/reservations`. [Try the Ember Ridge itinerary API](https://sevelova.dev/api/hikes/ember)

For AI agents, the site publishes an [RFC 9727 API catalog](https://sevelova.dev/.well-known/api-catalog) linked from the homepage's `Link` header, an [agent skill](https://sevelova.dev/.well-known/agent-skills/index.json) that explains the read-only APIs, and an [AI catalog](https://sevelova.dev/.well-known/ai-catalog.json). Portfolio pages return Markdown to requests with `Accept: text/markdown`. In browsers that support WebMCP, the portfolio and Trailhead register read-only tools for searching skills and reading hikes. `robots.txt` allows search and AI answers but not model training (`Content-Signal: ai-train=no, search=yes, ai-input=yes`).

## CI and production

- **Pushes and pull requests** run lint, type checking, local and Cloudflare builds, and Playwright. The workflow uploads an HTML test report. [Quality checks](.github/workflows/playwright.yml)
- **Nightly regression** runs the full Playwright suite at 02:17 UTC. It can also be started manually from the Actions tab. [Nightly workflow](.github/workflows/nightly.yml)
- **Production** deploys the tested commit after both quality jobs pass on a push to main. The deploy job applies remote D1 migrations, publishes the Worker and runs live smoke checks. GitHub’s production environment supplies the `CLOUDFLARE_API_TOKEN` secret and `CLOUDFLARE_ACCOUNT_ID` variable. The smoke report records the result after publication. [Production smoke tests](tests/smoke/)
