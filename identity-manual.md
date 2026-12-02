# anna. Identity Manual

Implementation guide for the visual identity layers of Anna Ševelová's QA portfolio: the path motif, mono labels, the berry accent, shortlist reactions and Geralt (the blue-tongued skink mascot).

## Notes for the implementer (Codex)

- Do the steps **in order**. Steps 1 and 2 define the variables and fonts that everything else uses.
- **Keep the site's existing serif (headlines) and sans (body) fonts.** The only new font is JetBrains Mono.
- If the site already has CSS variables for the cream background, forest green and text colour, **map to the existing ones** and add only the new tokens (`--berry`, `--berry-soft`, `--night`, `--tongue`).
- Paste the Geralt SVGs **exactly as given**. Don't redraw or simplify them.
- All animations must respect `prefers-reduced-motion`.
- Keep the existing shortlist logic. Step 7 only adds visual reactions on top of it.
- After each step, run its **Check** list.

---

## Step 1 · Colour tokens

All new components read their colours from these variables, so Geralt and the path follow the palette and dark mode automatically.

```css
:root {
  /* existing look — keep the site's own values if they already match */
  --cream: #F5F3EC;      /* page background, reading content */
  --card: #FBFAF6;       /* cards, Geralt's body fill */
  --mint: #DCE6DA;       /* "proof" sections */
  --ink: #232E26;        /* text */
  --muted: #5B655D;      /* secondary text */
  --line: #D6DACF;       /* borders */
  --forest: #3D5944;     /* primary, happy path, ✓ */

  /* new */
  --berry: #8C2D3B;      /* attention: count badge, edge cases, errors */
  --berry-soft: #F1DFE1; /* background of edge-case chips */
  --night: #27322A;      /* CTA blocks, footer */
  --tongue: #3F67A6;     /* Geralt's tongue. Non-negotiable. */
}

@media (prefers-color-scheme: dark) {
  :root {
    --cream: #131915;
    --card: #19211B;
    --mint: #1C2820;
    --ink: #E9EEE6;
    --muted: #A1ACA3;
    --line: #2B362E;
    --forest: #9CC0A3;
    --berry: #E58A96;
    --berry-soft: #3A2227;
    --night: #0D110E;
    --tongue: #8DB0E8;
    color-scheme: dark;
  }
}
```

**Check**
- Nothing looks different yet; these are only variables.
- With the OS in dark mode, the background turns dark green and the text light.

---

## Step 2 · Mono font and labels

A monospace font for small "system" text: labels, IDs, counts and statuses. Never use it for paragraphs.

Apply:
- `.eyebrow` for small labels above headings ("About me", "Project · QA leadership")
- `.mono` for counts ("78 matching skills"), statuses and the shortlist badge number
- `.skill-id` for a test-case style ID on each skill card: `QA-001`, `QA-002` … in the order the cards appear
- `.chip` and `.chip.edge` for tags

In `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap">
```

```css
:root {
  --font-mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace;
}

/* small labels above headings */
.eyebrow {
  font-family: var(--font-mono);
  font-size: 12.5px;
  letter-spacing: .04em;
  color: var(--muted);
}

/* counts, badges, statuses */
.mono {
  font-family: var(--font-mono);
  font-size: 12.5px;
  letter-spacing: .02em;
}

/* test-case style ID on each skill card */
.skill-id {
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--forest);
}

/* tags */
.chip {
  font-family: var(--font-mono);
  font-size: 12px;
  border-radius: 999px;
  padding: 3px 10px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink);
}
.chip.edge {               /* "✕ 20+ locales, one release" */
  border-color: transparent;
  background: var(--berry-soft);
  color: var(--berry);
}
```

Skill card top row:

```html
<div class="card-meta" style="display:flex;justify-content:space-between;gap:8px">
  <span class="skill-id">QA-024</span>
  <span class="mono" style="color:var(--muted)">automation</span>
</div>
<h3>Playwright</h3>
```

**Check**
- Labels and the badge number are monospace; body text is unchanged.
- Skill IDs run in order with no gaps. Renumber if skills are merged later.

---

## Step 3 · The logo dot

The full stop in "anna." becomes a status dot. It shows a check mark on hover, and whenever the logo has the class `is-flashing` (used in step 7). Apply it to both the header and the footer logo.

```html
<a class="logo" href="/" aria-label="anna. home">anna<span class="logo-dot"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M5.5 10.5l3 3 6-6.5"/></svg></span></a>
```

```css
.logo-dot {
  position: relative;
  display: inline-block;
  width: .32em;
  height: .32em;
  margin-left: 1px;
  border-radius: 50%;
  background: var(--forest);
}
.logo-dot svg {
  position: absolute;
  inset: -.12em;
  width: .56em;
  height: .56em;
  opacity: 0;
  transition: opacity .2s;
}
.logo-dot svg circle { fill: var(--forest); }
.logo-dot svg path {
  fill: none;
  stroke: var(--cream);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.logo:hover .logo-dot,
.logo.is-flashing .logo-dot { background: transparent; }
.logo:hover .logo-dot svg,
.logo.is-flashing .logo-dot svg { opacity: 1; }

/* footer version on the dark background */
footer .logo-dot { background: var(--cream); }
```

**Check**
- The dot sits on the baseline like a real full stop.
- Hovering shows the check; moving away brings the dot back.
- A screen reader announces the link as "anna. home".

---

## Step 4 · Berry accent rules

Berry works like a failed test in a report: rare, and it always means "look here".

| Use berry for | Keep green for |
|---|---|
| The shortlist count badge | Primary buttons and links |
| Edge-case chips (✕ 0 guests) | The happy path line and ✓ states |
| Error text and the 404 code | Headline italics |
| | Timeline dots |

Rules:
- `var(--berry)` only for the shortlist count badge, edge-case chips, and error and 404 text.
- `var(--berry-soft)` only as the background of edge-case chips.
- Never use berry for buttons, headings or links.

**Check**
- Berry appears in at most two or three places per page.

---

## Step 5 · The path motif

A green line for the happy path, with dotted berry side paths for edge cases. It goes on Home, below the hero (photo and intro text) and above "One QA. Many applications.", as a full-width divider. The labels come from the real Trailhead tests.

Behaviour:
- On page load, the green line draws from left to right over about 2 seconds, then the three side paths fade in one after another.
- With reduced motion, everything shows immediately.
- On phones the wrapper scrolls sideways, so the labels don't shrink.

```html
<div class="trail" style="overflow-x:auto">
  <svg viewBox="0 0 1040 190" role="img"
       aria-label="A green line labelled happy path, passed. Three dotted side paths end in red dots labelled 0 guests, two bookings for the last spot, and session expired.">
    <path class="trail-main" d="M8 120 C 160 120, 220 96, 360 96 S 560 128, 700 110 S 900 70, 1030 70"/>

    <path class="trail-branch d1" d="M250 104 C 280 130, 300 156, 340 168"/>
    <circle class="trail-edge d1" cx="340" cy="168" r="5"/>
    <text class="trail-fail d1" x="352" y="172">✕ 0 guests</text>

    <path class="trail-branch d2" d="M560 118 C 590 90, 610 56, 650 40"/>
    <circle class="trail-edge d2" cx="650" cy="40" r="5"/>
    <text class="trail-fail d2" x="662" y="44">✕ two bookings, last spot</text>

    <path class="trail-branch d3" d="M820 92 C 850 120, 880 146, 920 156"/>
    <circle class="trail-edge d3" cx="920" cy="156" r="5"/>
    <text class="trail-fail d3" x="932" y="160">✕ session expired</text>

    <circle class="trail-stop" cx="8" cy="120" r="6"/>
    <circle class="trail-stop" cx="1030" cy="70" r="6"/>
    <text x="20" y="146">start</text>
    <text class="trail-pass" x="880" y="56">✓ happy path · passed</text>
  </svg>
</div>
```

```css
.trail svg { display: block; width: 100%; min-width: 640px; height: auto; overflow: visible; }
.trail-main   { fill: none; stroke: var(--forest); stroke-width: 2.5; stroke-linecap: round; }
.trail-branch { fill: none; stroke: var(--berry); stroke-width: 2; stroke-dasharray: 1 7; stroke-linecap: round; }
.trail-stop   { fill: var(--cream); stroke: var(--forest); stroke-width: 2.5; }
.trail-edge   { fill: var(--berry); }
.trail text   { font-family: var(--font-mono); font-size: 12px; fill: var(--muted); }
.trail text.trail-pass { fill: var(--forest); font-weight: 500; }
.trail text.trail-fail { fill: var(--berry); }

/* draw-in animation, only for visitors who don't mind motion */
@media (prefers-reduced-motion: no-preference) {
  .trail-main {
    stroke-dasharray: 1400;
    stroke-dashoffset: 1400;
    animation: trail-draw 2.2s .3s ease-out forwards;
  }
  .trail-branch, .trail-edge, .trail text.trail-fail {
    opacity: 0;
    animation: trail-fade .6s ease-out forwards;
  }
  .trail .d1 { animation-delay: 1.2s; }
  .trail .d2 { animation-delay: 1.6s; }
  .trail .d3 { animation-delay: 2s; }
}
@keyframes trail-draw { to { stroke-dashoffset: 0; } }
@keyframes trail-fade { to { opacity: 1; } }
```

**Check**
- Reloading Home draws the line, then the three edge cases appear.
- With reduced motion on, everything appears at once.
- On a phone, the divider scrolls sideways and the labels stay readable.
- To edit a label, change the text inside `<text>`. To move a side path, change its `d` attribute and keep its circle at the end point.

---

## Step 6 · Experience timeline

The same path, running vertically, with each project as a stop. Wrap the Experience project list in `.timeline`, give each project the class `stop`, and keep the existing open/close behaviour and the IDs (`#project-axi`, `#project-scenic`, …). Inside each project, show the skill tags as `.chip` and add one `.chip.edge` describing the hardest edge case, for example "✕ 20+ locales, one release" for Axi.

```css
.timeline {
  position: relative;
  padding-left: 44px;
}
.timeline::before {             /* the path */
  content: "";
  position: absolute;
  left: 14px; top: 10px; bottom: 10px;
  width: 2.5px;
  border-radius: 2px;
  background: var(--forest);
}
.timeline .stop {
  position: relative;
  padding: 18px 0 26px;
}
.timeline .stop::before {       /* the stop */
  content: "";
  position: absolute;
  left: -37px; top: 24px;
  width: 14px; height: 14px;
  border-radius: 50%;
  background: var(--mint);
  border: 2.5px solid var(--forest);
}
.timeline .edges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
```

```html
<div class="timeline">
  <details class="stop" id="project-axi">
    <summary><b>Axi · QA Lead</b> <span class="mono">multiregion migration</span></summary>
    <p>Umbraco to Strapi and Next.js across more than 20 language and regional versions.</p>
    <div class="edges">
      <span class="chip">Playwright</span>
      <span class="chip">QA coordination</span>
      <span class="chip edge">✕ 20+ locales, one release</span>
    </div>
  </details>
  <!-- next project: another <details class="stop"> -->
</div>
```

**Check**
- Each dot lines up with its project title, including when the project is expanded.
- Deep links from Home (`/experience#project-axi`) still open the right project.

---

## Step 7 · Shortlist reactions

Keep the current shortlist logic. When a skill is added, three things happen:
1. The "Add to shortlist" button gets `aria-pressed="true"`, shows an animated check and changes its text to "Added".
2. The shortlist count badge (`.shortlist-count`) gets `is-bumping` for 350 ms.
3. The header logo gets `is-flashing` for 900 ms.

Call `celebrateAdd(button)` right after an item is added, and `resetAdd(button)` right after it's removed.

```html
<button class="add-btn" type="button" aria-pressed="false">
  <svg class="tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg>
  <span>Add to shortlist</span>
</button>
```

```css
.add-btn .tick { width: 16px; height: 16px; display: none; }
.add-btn .tick path {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
}
.add-btn[aria-pressed="true"] { background: transparent; color: var(--forest); }
.add-btn[aria-pressed="true"] .tick { display: inline-block; }
.add-btn[aria-pressed="true"] .tick path { animation: tick-draw .35s ease-out forwards; }

/* the shortlist count in the header */
.shortlist-count { background: var(--berry); color: var(--cream); font-family: var(--font-mono); }
.shortlist-count.is-bumping { animation: count-bump .35s ease; }

@keyframes tick-draw { to { stroke-dashoffset: 0; } }
@keyframes count-bump { 40% { transform: scale(1.35); } }

@media (prefers-reduced-motion: reduce) {
  .add-btn[aria-pressed="true"] .tick path { animation: none; stroke-dashoffset: 0; }
  .shortlist-count.is-bumping { animation: none; }
}
```

```js
// Call right after a skill is added to the shortlist.
function celebrateAdd(button) {
  button.setAttribute('aria-pressed', 'true');
  button.querySelector('span').textContent = 'Added';

  const count = document.querySelector('.shortlist-count');
  if (count) {
    count.classList.remove('is-bumping');
    void count.offsetWidth;            // restart the animation
    count.classList.add('is-bumping');
  }

  const logo = document.querySelector('header .logo');
  if (logo) {
    logo.classList.add('is-flashing');
    setTimeout(() => logo.classList.remove('is-flashing'), 900);
  }
}

// Call right after a skill is removed.
function resetAdd(button) {
  button.setAttribute('aria-pressed', 'false');
  button.querySelector('span').textContent = 'Add to shortlist';
}
```

**Check**
- Adding, removing and adding again plays the animation every time.
- Using the keyboard (Tab to the button, then Enter) triggers the same reaction.
- The badge number still matches the number of distinct skills in the shortlist.

---

## Step 8 · Geralt, three poses

A line drawing of Geralt, Anna's blue-tongued skink. He takes his colours from the CSS variables, so he follows dark mode too. Create three reusable components (`GeraltStanding`, `Geralt404`, `GeraltSleeping`) from the SVGs below. They are decorative, so keep `aria-hidden="true"`. Use them only for the states in step 9.

Shared CSS:

```css
.geralt { width: 200px; max-width: 90%; height: auto; }
.geralt .g-body   { fill: var(--card); stroke: var(--forest); stroke-width: 2.2; stroke-linejoin: round; }
.geralt .g-band   { fill: none; stroke: var(--forest); stroke-width: 1.6; opacity: .55; }
.geralt .g-leg    { fill: none; stroke: var(--forest); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.geralt .g-eye    { fill: var(--forest); }
.geralt .g-tongue { fill: none; stroke: var(--tongue); stroke-width: 2.2; stroke-linecap: round; }
.geralt .g-ground { fill: none; stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 1 6; stroke-linecap: round; }
.geralt .g-cliff  { fill: none; stroke: var(--forest); stroke-width: 2.5; stroke-linecap: round; }
.geralt .g-label  { font-family: var(--font-mono); fill: var(--berry); }
.geralt .g-zzz    { font-family: var(--font-mono); fill: var(--muted); }
```

### GeraltStanding

```html
<svg class="geralt" viewBox="0 0 220 90" aria-hidden="true">
  <path class="g-ground" d="M10 78 H 210"/>
  <path class="g-tongue" d="M24 46 l-10 -4 M24 46 l-10 4"/>
  <path class="g-body" d="M24 46 C 30 34, 46 31, 60 34 C 92 29, 136 33, 160 39 C 182 44, 200 47, 214 49 C 200 52, 182 54, 160 55 C 136 59, 92 61, 60 57 C 46 60, 30 57, 24 46 Z"/>
  <path class="g-band" d="M84 33 C 80 45, 80 50, 84 59 M104 32 C 100 45, 100 50, 104 60 M124 33 C 120 45, 120 50, 124 59 M144 36 C 140 46, 140 50, 144 57"/>
  <path class="g-leg" d="M70 56 l-6 13 l-7 2 M70 34 l-6 -13 l-7 -2 M146 56 l6 12 l7 2 M146 37 l6 -12 l7 -2"/>
  <circle class="g-eye" cx="38" cy="42" r="2.6"/>
</svg>
```

### Geralt404 (at the cliff edge)

```html
<svg class="geralt" viewBox="0 0 220 90" aria-hidden="true">
  <path class="g-cliff" d="M8 70 H 120 L 120 88"/>
  <path class="g-ground" d="M132 82 C 160 82, 190 84, 214 86"/>
  <g transform="translate(-6 -6) scale(.62)">
    <path class="g-tongue" d="M24 46 l-10 -4 M24 46 l-10 4"/>
    <path class="g-body" d="M24 46 C 30 34, 46 31, 60 34 C 92 29, 136 33, 160 39 C 182 44, 200 47, 214 49 C 200 52, 182 54, 160 55 C 136 59, 92 61, 60 57 C 46 60, 30 57, 24 46 Z"/>
    <path class="g-band" d="M84 33 C 80 45, 80 50, 84 59 M104 32 C 100 45, 100 50, 104 60 M124 33 C 120 45, 120 50, 124 59 M144 36 C 140 46, 140 50, 144 57"/>
    <path class="g-leg" d="M70 56 l-6 13 l-7 2 M70 34 l-6 -13 l-7 -2 M146 56 l6 12 l7 2 M146 37 l6 -12 l7 -2"/>
    <circle class="g-eye" cx="38" cy="42" r="2.6"/>
  </g>
  <text class="g-label" x="150" y="40" font-size="22">404</text>
</svg>
```

### GeraltSleeping

```html
<svg class="geralt" viewBox="0 0 220 90" aria-hidden="true">
  <path class="g-ground" d="M10 78 H 210"/>
  <path class="g-body" d="M60 60 C 40 60, 34 44, 52 36 C 70 28, 110 28, 140 34 C 170 40, 176 56, 156 62 C 136 68, 100 70, 84 64 C 70 70, 52 70, 60 60 Z"/>
  <path class="g-band" d="M92 31 C 88 44, 88 52, 92 66 M114 31 C 110 44, 110 52, 114 67 M134 34 C 130 46, 130 52, 134 64"/>
  <path class="g-leg" d="M150 62 C 170 70, 196 70, 208 62"/>
  <circle class="g-eye" cx="64" cy="44" r="2.6"/>
  <path class="g-band" d="M58 50 q4 3 8 0" style="opacity:.9"/>
  <text class="g-zzz" x="168" y="34" font-size="14">z z</text>
</svg>
```

**Check**
- The tongue is blue.
- In dark mode the outline turns light green and the body stays readable.
- To resize him, change the width on the `<svg>`; the drawing scales without blurring.

---

## Step 9 · Empty and error states

Create an `EmptyState` component: an illustration slot on a mint rounded panel, a mono status line, a serif headline, one sentence, and one or two buttons. Use it in three places:

| Where | Pose | Status | Headline | Text | Action |
|---|---|---|---|---|---|
| Skills search, no results | GeraltStanding | `0 matching skills` | Nothing here. | Geralt searched every card. Nothing matches “{query}”. Try “Playwright” or “accessibility”. | Clear search |
| 404 page (must return HTTP 404) | Geralt404 | `HTTP 404` | Off the happy path. | This page doesn't exist, but finding it means you're testing properly. Here's the way back. | Home · Skills |
| Empty shortlist dialog | GeraltSleeping | `shortlist · 0 items` | Waiting for a pick. | Geralt is curled up until you add your first skill. Start with a ready-made bundle if you're not sure. | Browse skills |

```html
<div class="empty-state">
  <div class="empty-state-art">
    <!-- one Geralt SVG here -->
  </div>
  <span class="mono empty-state-status">0 matching skills</span>
  <h3>Nothing here.</h3>
  <p>Geralt searched every card. Nothing matches “xyzzy”. Try “Playwright” or “accessibility”.</p>
  <div class="empty-state-actions">
    <button type="button">Clear search</button>
  </div>
</div>
```

```css
.empty-state {
  display: grid;
  gap: 12px;
  align-content: start;
  max-width: 420px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 16px;
}
.empty-state-art {
  height: 120px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--mint);
}
.empty-state-status { color: var(--berry); }
.empty-state h3 { font-size: 28px; }   /* uses the site's serif headline font */
.empty-state p { color: var(--muted); }
.empty-state-actions { display: flex; gap: 10px; flex-wrap: wrap; }

/* keeps the footer at the bottom when a page is short (e.g. no search results) */
body { min-height: 100vh; display: flex; flex-direction: column; }
main { flex: 1; }
```

**Check**
- Searching "xyzzy" on Skills shows Geralt, and the footer stays at the bottom of the window.
- A made-up URL shows the 404 page, and dev tools › Network shows status **404**, not 200.
- Opening an empty shortlist shows Geralt asleep.

---

## Step 10 · Section roles

| Background | Job | Where |
|---|---|---|
| Cream `var(--cream)` | Content to read | Hero, About text, skill cards |
| Mint `var(--mint)` | Proof | "QA in practice", Experience, case studies, Geralt panels |
| Night green `var(--night)` | Action | "Configure your QA" block, footer |

Also, every headline has exactly one italic green phrase at the end: "Pick what *matters.*", "What I've *tested.*", "Case *studies.*"

**Check**
- Scrolling Home top to bottom goes cream, mint, night.
- Every page headline has one italic phrase.

---

## Step 11 · Final check

| Area | What to do | Pass when |
|---|---|---|
| Themes | Switch system light/dark, reload each page | No unreadable text; Geralt and the path follow the theme |
| Motion | Turn on Reduce motion, reload Home | Path and checks appear without animation |
| Keyboard | Tab through Home, Skills, the shortlist and checkout | Every control is reachable and has a visible focus ring |
| Phone | Dev tools › device toolbar, 375 px wide | No sideways scrolling except the path divider |
| Accessibility | Lighthouse and axe DevTools on each page | Accessibility 95+, no serious axe issues |
| 404 | Open a made-up URL | Branded page, HTTP status 404 |
| Berry budget | Scroll each page | Berry appears in two or three places at most |
