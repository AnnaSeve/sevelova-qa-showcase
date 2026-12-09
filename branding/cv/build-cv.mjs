// Builds Anna's CV in the portfolio identity (light mode) as HTML and A4 PDF, in English and Czech.
// Run from the project root:  node branding/cv/build-cv.mjs
import { chromium } from '@playwright/test';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const content = {
  en: {
    lang: 'en',
    eyebrow: 'QA ENGINEER · TEST AUTOMATION',
    location: 'Brno, Czech Republic',
    aboutTitle: ['About', 'me.'],
    about: 'QA Engineer with 4+ years of experience across international web and mobile projects. I combine hands-on functional and exploratory testing with automation, risk-based test planning, release support, and cross-functional coordination, along with technical SEO and accessibility audits.',
    education: ['Education', 'Digital Academy – Testing', 'Czechitas · 2022'],
    skillsTitle: 'Skills',
    skills: ['Test automation (Playwright, Cypress)', 'Risk-based test planning', 'Exploratory & regression testing', 'API testing (Postman)', 'Accessibility & WCAG audits', 'Technical SEO & migration QA', 'AI-assisted testing'],
    languagesTitle: 'Languages',
    languages: [['Czech', 'native'], ['English', 'B2']],
    workTitle: ['Work', 'experience.'],
    job: { dates: '2022 – present', company: 'NOTUM Technologies', role: 'QA Software Tester / QA Engineer', intro: 'Quality assurance across varied client engagements, from migration projects to long-term product maintenance.' },
    groups: [
      ['Test strategy, collaboration & releases', [
        'Plan functional, exploratory, integration, regression, cross-browser, and end-to-end testing, adapting depth and coverage to application risk and available time.',
        'Create testing strategies and checklists, identify critical user journeys and integration risks, and communicate findings and release concerns to project stakeholders.',
        'Coordinate QA activities across distributed development and testing teams; clarify expected behaviour directly with developers, project managers, and international clients.'
      ]],
      ['Test automation & technical validation', [
        'Build, extend, and maintain Playwright and Cypress automated suites using JavaScript and TypeScript, including smoke, regression, and mock coverage.',
        'Work with visual regression checks and continuous-integration quality controls.',
        'Use Postman for API-level checks and validate behaviour across CMS content, application interfaces, and connected services.'
      ]],
      ['Accessibility, SEO, migrations & AI', [
        'Test CMS migrations with attention to content parity, navigation, URL and redirect behaviour, and the risk of losing established organic search traffic.',
        'Perform technical SEO checks, accessibility audits using axe/WCAG principles, and Lighthouse CI/performance checks; report actionable issues and verify improvements.',
        'Use ChatGPT, Claude Code, and Codex for requirements review, test ideas and edge cases, and automated-test debugging/refactoring; critically inspect and validate AI output.'
      ]]
    ],
    continued: 'continued',
    techTitle: 'Technical skills',
    tech: [
      ['Automation', 'Playwright · Cypress · TypeScript · JavaScript · E2E · smoke/regression · visual regression'],
      ['QA practices', 'Risk-based planning · exploratory testing · API testing (Postman) · release validation · test documentation'],
      ['Web quality', 'Accessibility · WCAG · technical SEO · Lighthouse CI · performance · migration QA'],
      ['Tooling', 'Git · GitHub · Bitbucket · Jira · Azure DevOps · BrowserStack · Strapi · Next.js · React'],
      ['AI-assisted work', 'ChatGPT · Claude Code · Codex · test design · requirements analysis · coding support and output verification']
    ],
    projectsTitle: ['Selected', 'projects.'],
    caseStudy: 'Case study',
    projects: [
      ['Axi — QA Lead', 'Multi-region website migration and ongoing development', 'Led QA activities for Axi’s website migration from Umbraco to Strapi and Next.js, supporting a platform serving 20+ locales. Planned testing around project risks and release priorities, coordinated with developers and the client’s QA team, and communicated findings and release concerns. Built the complete test automation infrastructure and maintained automated checks with Cypress and later with Playwright, alongside functional, visual regression, accessibility, and technical SEO testing.', 'https://www.notum.tech/case-studies/axi-umbraco-to-strapi-migration'],
      ['Meilisearch', 'CMS migration', 'QA for migration and SEO-sensitive behaviour, protecting content discoverability and search traffic.', 'https://www.notum.tech/case-studies/how-we-helped-meilisearch-to-get-the-most-out-of-strapi'],
      ['Strapi.io', 'Long-term website maintenance', 'Ongoing website QA, accessibility (axe) and technical SEO checks.', 'https://www.notum.tech/case-studies/official-strapi-io-website-long-term-maintenance'],
      ['Direct', 'Multi-brand CMS migration', 'QA for a multi-brand CMS migration across a multi-site setup.', 'https://www.notum.tech/case-studies/direct-insurance-multi-brand-strapi-migration'],
      ['Docmine', 'Interactive media experiences', 'Tested interactive storytelling and editorial web experiences.', 'https://www.notum.tech/case-studies/long-term-partnership-with-docmine-to-power-top-swiss-news-outlets'],
      ['Mobile applications', 'Smaller client projects', 'Functional testing, incl. a flight-training scheduling app for student pilots.', null]
    ],
    ownTitle: ['Portfolio', 'projects.'],
    own: [
      ['Trailhead', 'Playwright · TypeScript · UI and API testing', 'A fictional guided-hike booking app with real booking rules. The Playwright suite sends concurrent requests for the last spots, checks that a reservation survives a reload, and verifies that cancelling restores capacity.', 'https://sevelova.dev/case-studies/trailhead/tests', 'Read the tests'],
      ['sevelova.dev', 'Playwright · axe · UI, API and accessibility', 'My portfolio doubles as an app worth testing: a searchable skill catalogue, preset skill sets, a shortlist that survives reloads, and a checkout that sends an inquiry, all covered by Playwright and axe checks.', 'https://sevelova.dev/case-studies/portfolio/tests', 'Read the tests']
    ],
    earlierTitle: ['Earlier', 'experience.'],
    earlier: ['Manufaktura', 'Store Manager', 'Managed day-to-day store operations, with a strong focus on leading and motivating the team, organising responsibilities, and maintaining customer service standards.'],
    portfolioNote: 'Portfolio, test code and case studies',
    linksTitle: 'Links',
    linkPortfolio: 'Portfolio & test code',
    linkLinkedin: 'LinkedIn profile',
    edges: ['✕ 29 February', '✕ double-click on “Pay”']
  },
  cz: {
    lang: 'cs',
    eyebrow: 'QA ENGINEER · AUTOMATIZACE TESTŮ',
    location: 'Brno',
    aboutTitle: ['O', 'mně.'],
    about: 'QA Engineer s více než čtyřletou praxí na mezinárodních webových a mobilních projektech. Propojuji funkční a exploratorní testování s automatizací, plánováním na základě rizik, podporou releasů a koordinací QA aktivit. Mám zkušenosti s migracemi CMS citlivými na SEO, dlouhodobou údržbou platforem, přístupností a výkonem webu.',
    education: ['Vzdělání', 'Digitální akademie – Testování', 'Czechitas · 2022'],
    skillsTitle: 'Dovednosti',
    skills: ['Automatizace testů (Playwright, Cypress)', 'Testování na základě rizik', 'Exploratorní a regresní testování', 'Testování API (Postman)', 'Audity přístupnosti a WCAG', 'Technické SEO a testování migrací', 'Testování s podporou AI'],
    languagesTitle: 'Jazyky',
    languages: [['Čeština', 'rodilá mluvčí'], ['Angličtina', 'B2']],
    workTitle: ['Pracovní', 'zkušenosti.'],
    job: { dates: '2022 – současnost', company: 'NOTUM Technologies', role: 'QA Software Tester / QA Engineer', intro: 'Testování různorodých klientských projektů od migrací po dlouhodobý rozvoj a údržbu webových aplikací.' },
    groups: [
      ['Testovací strategie, komunikace a releasy', [
        'Plánuji a provádím funkční, exploratorní, integrační, regresní, cross-browser a E2E testování s ohledem na rizika, rozsah a priority projektu.',
        'Připravuji testovací strategie a checklisty, identifikuji kritické scénáře a integrační rizika a komunikuji nálezy i rizika vydání.',
        'Koordinuji QA aktivity v distribuovaných týmech; upřesňuji očekávané chování s vývojáři, projektovými manažery a zahraničními klienty.'
      ]],
      ['Automatizace a technické testování', [
        'Tvořím, rozšiřuji a udržuji automatizované testy v Playwright a Cypress pomocí JavaScriptu a TypeScriptu, včetně smoke, regresních a formulářových scénářů.',
        'Pracuji s vizuální regresí a automatickými kontrolami v CI; analyzuji selhání testů a odlišuji skutečné změny aplikace od průběžně měněného obsahu.',
        'Testuji API pomocí Postmanu a ověřuji vazby mezi CMS obsahem, uživatelským rozhraním a návaznými službami.'
      ]],
      ['Přístupnost, SEO, migrace a AI', [
        'Ověřuji migrace CMS se zaměřením na konzistenci obsahu, navigaci, URL a přesměrování i rizika pro organickou návštěvnost.',
        'Provádím kontroly technického SEO, přístupnosti pomocí axe a principů WCAG a výkonu pomocí Lighthouse CI; připravuji nálezy a ověřuji opravy.',
        'Využívám ChatGPT, Claude Code a Codex při analýze požadavků, návrhu scénářů, ladění a refaktoringu testů; výstupy AI vždy kriticky vyhodnocuji.'
      ]]
    ],
    continued: 'pokračování',
    techTitle: 'Technické znalosti',
    tech: [
      ['Automatizace', 'Playwright · Cypress · TypeScript · JavaScript · E2E · smoke/regresní testy · vizuální regrese'],
      ['QA přístupy', 'Risk-based testování · exploratorní testování · API (Postman) · validace releasů · dokumentace'],
      ['Kvalita webu', 'Přístupnost · axe · WCAG · technické SEO · Lighthouse CI · výkon · testování migrací'],
      ['Nástroje', 'Git · GitHub · Bitbucket · Jira · Azure DevOps · BrowserStack · Strapi · Next.js · React · Vue'],
      ['AI v práci', 'ChatGPT · Claude Code · Codex · návrh scénářů · analýza požadavků · podpora kódování a ověřování výstupů']
    ],
    projectsTitle: ['Vybrané', 'projekty.'],
    caseStudy: 'Případová studie',
    projects: [
      ['Axi — QA Lead', 'Migrace a průběžný rozvoj multiregionálního webu', 'Vedla jsem QA aktivity při migraci webu Axi z Umbraco na Strapi a Next.js pro platformu s více než 20 jazykovými a regionálními verzemi. Plánovala jsem testování podle rizik a priorit releasů, koordinovala spolupráci s vývojáři a QA týmem klienta a komunikovala nálezy i rizika vydání. Navrhla jsem automatizovanou testovací infrastrukturu, udržovala testy v Cypressu a později v Playwrightu a prováděla funkční testování, vizuální regresi, audity přístupnosti a technického SEO.', 'https://www.notum.tech/case-studies/axi-umbraco-to-strapi-migration'],
      ['Meilisearch', 'Migrace CMS', 'Testování migrace a SEO citlivých oblastí s důrazem na ochranu organické návštěvnosti.', 'https://www.notum.tech/case-studies/how-we-helped-meilisearch-to-get-the-most-out-of-strapi'],
      ['Strapi.io', 'Dlouhodobá údržba webu', 'Průběžné QA webu, kontroly přístupnosti a technického SEO.', 'https://www.notum.tech/case-studies/official-strapi-io-website-long-term-maintenance'],
      ['Direct', 'Migrace více značek do CMS', 'Testování migrace více značek do CMS napříč několika weby.', 'https://www.notum.tech/case-studies/direct-insurance-multi-brand-strapi-migration'],
      ['Docmine', 'Interaktivní mediální projekty', 'Testování interaktivních příběhů a mediálních formátů.', 'https://www.notum.tech/case-studies/long-term-partnership-with-docmine-to-power-top-swiss-news-outlets'],
      ['Mobilní aplikace', 'Menší klientské projekty', 'Funkční testování, mj. aplikace pro plánování leteckého výcviku.', null]
    ],
    ownTitle: ['Vlastní', 'projekty.'],
    own: [
      ['Trailhead', 'Playwright · TypeScript · UI a API testy', 'Fiktivní aplikace pro rezervaci horských túr se skutečnými pravidly rezervací. Testy v Playwrightu posílají souběžné požadavky na poslední volná místa, ověřují, že rezervace přežije obnovení stránky, a že zrušení vrátí kapacitu.', 'https://sevelova.dev/case-studies/trailhead/tests', 'Zobrazit testy'],
      ['sevelova.dev', 'Playwright · axe · UI, API a přístupnost', 'Moje portfolio je zároveň aplikace, kterou má smysl testovat: vyhledávatelný katalog dovedností, předpřipravené sady, shortlist, který přežije obnovení stránky, a checkout s odesláním poptávky. Vše pokrývají testy v Playwrightu a kontroly přístupnosti pomocí axe.', 'https://sevelova.dev/case-studies/portfolio/tests', 'Zobrazit testy']
    ],
    earlierTitle: ['Předchozí', 'praxe.'],
    earlier: ['Manufaktura', 'Vedoucí prodejny', 'Řídila jsem každodenní provoz prodejny s důrazem na vedení a motivaci týmu, organizaci odpovědností a udržení standardů zákaznického servisu.'],
    portfolioNote: 'Portfolio, testy a případové studie',
    linksTitle: 'Odkazy',
    linkPortfolio: 'Portfolio a testy',
    linkLinkedin: 'Profil na LinkedInu',
    edges: ['✕ 29. února', '✕ dvojklik na „Zaplatit“']
  }
};

const portrait = pathToFileURL(fileURLToPath(new URL('../../public/anna-sevelova-with-geralt-blue-tongued-skink.webp', import.meta.url))).href;
const title = ([plain, italic]) => `${esc(plain)} <em>${esc(italic)}</em>`;

function page1(c) {
  return `
<section class="page">
  <header class="head">
    <img class="portrait" src="${portrait}" alt="">
    <div class="head-copy">
      <p class="eyebrow">${esc(c.eyebrow)}</p>
      <h1>Anna Ševelová</h1>
      <p class="tagline">Beyond the <em>happy path.</em></p>
      <p class="contact">
        <span>+420 774 139 304</span><span class="sep">·</span>
        <a href="mailto:sevelova.an@gmail.com">sevelova.an@gmail.com</a><span class="sep">·</span>
        <span>${esc(c.location)}</span>
      </p>
    </div>
  </header>
  <svg class="trail" viewBox="0 0 700 58" aria-hidden="true">
    <path class="trail-main" d="M6 32 C 150 32, 210 20, 340 21 S 560 33, 694 22"/>
    <path class="trail-branch" data-at=".22" data-dx="40" data-dy="16"/><circle class="trail-edge" r="2.6"/><text class="trail-fail">${esc(c.edges[0])}</text>
    <path class="trail-branch" data-at=".55" data-dx="38" data-dy="-14"/><circle class="trail-edge" r="2.6"/><text class="trail-fail">${esc(c.edges[1])}</text>
    <circle class="trail-stop" cx="6" cy="32" r="3.6"/><circle class="trail-stop" cx="694" cy="22" r="3.6"/>
    <text class="trail-note" x="14" y="50">start</text>
    <text class="trail-pass" x="686" y="11" text-anchor="end">✓ happy path · passed</text>
  </svg>
  <div class="cols">
    <aside class="side">
      <section><h2 class="label">${esc(c.linksTitle)}</h2>
        <div class="links">
          <a class="link-card" href="https://sevelova.dev"><span class="link-name">sevelova.dev <span class="arrow">↗</span></span><span class="meta">${esc(c.linkPortfolio)}</span></a>
          <a class="link-card" href="https://www.linkedin.com/in/anna-sevelova/"><span class="link-name">LinkedIn <span class="arrow">↗</span></span><span class="meta">${esc(c.linkLinkedin)}</span></a>
        </div>
      </section>
      <section><h2 class="label">${esc(c.education[0])}</h2>
        <p class="strong">${esc(c.education[1])}</p><p class="meta">${esc(c.education[2])}</p></section>
      <section><h2 class="label">${esc(c.skillsTitle)}</h2>
        <ul class="checks">${c.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
      <section><h2 class="label">${esc(c.languagesTitle)}</h2>
        <ul class="langs">${c.languages.map(([l, lvl]) => `<li><span>${esc(l)}</span><span class="meta">${esc(lvl)}</span></li>`).join('')}</ul></section>
    </aside>
    <main class="main">
      <section><h2 class="h">${title(c.aboutTitle)}</h2><p class="lead">${esc(c.about)}</p></section>
      <section>
        <h2 class="h">${title(c.workTitle)}</h2>
        <div class="job-head"><span class="mono">${esc(c.job.dates)}</span><span class="mono">${esc(c.job.company)}</span></div>
        <h3 class="role">${esc(c.job.role)}</h3>
        <p class="intro">${esc(c.job.intro)}</p>
        ${c.groups.map(group).join('')}
      </section>
    </main>
  </div>
</section>`;
}

function group([heading, items]) {
  return `<div class="group"><h4>${esc(heading)}</h4><ul class="bullets">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
}

function page2(c) {
  return `
<section class="page">
  <header class="mini-head">
    <span class="mini-name">Anna Ševelová</span>
    <span class="mono">${esc(c.eyebrow)}</span>
  </header>
  <div class="cols">
    <aside class="side">
      <section><h2 class="label">${esc(c.techTitle)}</h2>
        ${c.tech.map(([h, t]) => `<div class="tech"><p class="strong">${esc(h)}</p><p class="meta">${esc(t)}</p></div>`).join('')}
      </section>
    </aside>
    <main class="main">
      <section>
        <h2 class="h">${title(c.projectsTitle)}</h2>
        ${c.projects.map(([name, sub, text, url]) => `
          <div class="project">
            <p class="project-head"><span class="project-name">${esc(name)}</span><span class="mono">${esc(sub)}</span></p>
            <p>${esc(text)}${url ? ` <a class="case" href="${url}">${esc(c.caseStudy)} ↗</a>` : ''}</p>
          </div>`).join('')}
      </section>
      <section>
        <h2 class="h">${title(c.ownTitle)}</h2>
        ${c.own.map(([name, sub, text, url, label]) => `
          <div class="project">
            <p class="project-head"><span class="project-name">${esc(name)}</span><span class="mono">${esc(sub)}</span></p>
            <p>${esc(text)} <a class="case" href="${url}">${esc(label)} ↗</a></p>
          </div>`).join('')}
      </section>
      <section>
        <h2 class="h">${title(c.earlierTitle)}</h2>
        <div class="job-head"><span class="mono">${esc(c.earlier[0])}</span></div>
        <h3 class="role">${esc(c.earlier[1])}</h3>
        <p>${esc(c.earlier[2])}</p>
      </section>
      <footer class="bookend">
        <svg viewBox="0 0 420 30" aria-hidden="true">
          <path class="trail-main" d="M4 22 C 90 22, 140 12, 230 13 S 360 20, 412 12"/>
          <path class="trail-branch" data-at=".4" data-dx="34" data-dy="-10"/><circle class="trail-edge" r="2.2"/><text class="trail-fail">✕ 404</text>
          <circle class="trail-stop" cx="4" cy="22" r="3"/><circle class="trail-stop" cx="412" cy="12" r="3"/>
        </svg>
        <p><a class="mono bookend-link" href="https://sevelova.dev">✓ sevelova.dev</a><span class="mono"> · ${esc(c.portfolioNote)}</span></p>
      </footer>
    </main>
  </div>
</section>`;
}

const css = `
@page { size: A4; margin: 0; }
:root {
  --paper: #f6f6ee; --side: #e9eee4; --pale: #dce4d7; --ink: #2c352c; --muted: #4e594d;
  --sage: #485b49; --line: #c9d3c5; --berry: #8c2d3b;
  --display: "Newsreader", Georgia, serif; --body: "Hanken Grotesk", system-ui, sans-serif;
  --mono: "JetBrains Mono", ui-monospace, Menlo, monospace;
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--paper); }
body { font: 400 9.1pt/1.5 var(--body); color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
p, h1, h2, h3, h4, ul { margin: 0; padding: 0; }
ul { list-style: none; }
em { font-style: italic; color: var(--sage); font-weight: 500; }

.page { position: relative; width: 210mm; height: 297mm; overflow: hidden; break-after: page; display: flex; flex-direction: column;
  background: radial-gradient(60% 40% at 0% 0%, #e7ede3 0%, transparent 70%), var(--paper); }
.page:last-child { break-after: auto; }

.head { display: grid; grid-template-columns: 34mm 1fr; gap: 9mm; align-items: center; padding: 14mm 14mm 4mm; }
.portrait { width: 34mm; height: 40mm; object-fit: cover; object-position: center 22%; border-radius: 5mm; display: block; }
.eyebrow { font: 600 7.4pt var(--mono); letter-spacing: .14em; color: var(--muted); }
h1 { font: 500 31pt/1 var(--display); letter-spacing: -.02em; margin-top: 2.2mm; }
.tagline { font: 500 13pt/1.2 var(--display); margin-top: 1.4mm; }
.contact { display: flex; align-items: baseline; gap: 2.6mm; margin-top: 4.4mm; font: 500 7.6pt var(--mono); color: var(--muted); white-space: nowrap; }
.contact .sep { color: var(--line); }
.trail-fail { font: 500 8px var(--mono); fill: var(--berry); }
.trail-note { font: 500 8px var(--mono); fill: var(--muted); }
.links { display: grid; gap: 2.2mm; }
.link-card { display: grid; gap: .4mm; padding: 2.4mm 3mm; border: .7pt solid var(--line); border-radius: 2.6mm; background: var(--paper); }
.link-name { font: 600 9pt var(--body); color: var(--sage); }
.link-card .meta { font: 500 6.8pt var(--mono); }
.arrow { font-family: var(--mono); font-size: 8pt; }

.trail { display: block; width: calc(100% - 28mm); margin: 0 14mm 2mm; height: auto; }
.trail-main { fill: none; stroke: var(--sage); stroke-width: 1.6; stroke-linecap: round; }
.trail-branch { fill: none; stroke: var(--berry); stroke-width: 1.3; stroke-dasharray: 1 4; stroke-linecap: round; }
.trail-edge { fill: var(--berry); }
.trail-stop { fill: var(--paper); stroke: var(--sage); stroke-width: 1.6; }
.trail-pass { font: 600 8.5px var(--mono); fill: var(--sage); }

.cols { flex: 1; display: grid; grid-template-columns: 58mm 1fr; gap: 8mm; padding: 0 14mm 0 0; }
.side { background: var(--side); border-radius: 0 6mm 0 0; padding: 8mm 6mm 10mm 14mm; display: grid; align-content: start; gap: 8mm; }
.label { font: 600 7pt var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--sage); padding-bottom: 1.6mm; margin-bottom: 2.4mm; border-bottom: .6pt solid var(--line); }
.strong { font-weight: 600; }
.meta { color: var(--muted); font-size: 8.2pt; }
.mono { font: 500 7.2pt var(--mono); color: var(--muted); letter-spacing: .02em; }
.checks { display: grid; gap: 2mm; }
.checks li { display: grid; grid-template-columns: 4mm 1fr; }
.checks li::before { content: "✓"; font: 600 7.6pt var(--mono); color: var(--sage); }
.langs { display: grid; gap: 1.4mm; }
.langs li { display: flex; justify-content: space-between; gap: 3mm; }
.tech + .tech { margin-top: 4.4mm; }
.tech .strong { margin-bottom: .6mm; }
.bookend { margin-top: auto; display: grid; gap: 2mm; }
.bookend svg { width: 100%; height: auto; display: block; }
.bookend-link { color: var(--sage); font-weight: 600; }

.main { padding: 8mm 0 12mm; display: flex; flex-direction: column; gap: 8mm; }
.h { font: 500 17.5pt/1.05 var(--display); letter-spacing: -.01em; margin-bottom: 3mm; }
.lead { font-size: 9.6pt; color: var(--ink); }
.job-head { display: flex; gap: 4mm; justify-content: space-between; }
.role { font: 600 11pt var(--body); margin-top: 1mm; }
.intro { font-style: italic; color: var(--muted); margin-top: .8mm; }
.group { margin-top: 4.4mm; }
.group h4 { font: 600 9.1pt var(--body); color: var(--sage); margin-bottom: 1.4mm; }
.bullets { display: grid; gap: 1.8mm; }
.bullets li { display: grid; grid-template-columns: 3.6mm 1fr; }
.bullets li::before { content: "›"; font: 600 9pt/1.3 var(--mono); color: var(--berry); }
.project + .project { margin-top: 4.2mm; }
.project-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: .4mm 2.5mm; margin-bottom: .6mm; }
.project-name { font: 600 9.8pt var(--body); }
.case { color: var(--sage); font-weight: 600; white-space: nowrap; border-bottom: .6pt solid var(--line); }

.mini-head { display: flex; justify-content: space-between; align-items: baseline; padding: 12mm 14mm 0; }
.mini-name { font: 500 15pt var(--display); }
.page:not(:first-child) .cols { margin-top: 5mm; }
`;

function html(c) {
  return `<!doctype html>
<html lang="${c.lang}"><head><meta charset="utf-8">
<title>Anna Ševelová · CV</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;1,6..72,500&display=swap">
<style>${css}</style></head>
<body>${page1(c)}${page2(c)}
<script>
// Attach every dotted edge-case branch exactly to the happy path, then put its dot at the end.
for (const svg of document.querySelectorAll('svg')) {
  const main = svg.querySelector('.trail-main');
  if (!main) continue;
  const length = main.getTotalLength();
  for (const branch of svg.querySelectorAll('.trail-branch[data-at]')) {
    const p = main.getPointAtLength(length * Number(branch.dataset.at));
    const dx = Number(branch.dataset.dx), dy = Number(branch.dataset.dy);
    const end = { x: p.x + dx, y: p.y + dy };
    branch.setAttribute('d', ['M', p.x, p.y, 'C', p.x + dx * .25, p.y + dy * .7, p.x + dx * .55, p.y + dy, end.x, end.y].join(' '));
    const dot = branch.nextElementSibling;
    if (dot?.classList.contains('trail-edge')) { dot.setAttribute('cx', end.x); dot.setAttribute('cy', end.y); }
    const label = dot?.nextElementSibling;
    if (label?.classList.contains('trail-fail')) { label.setAttribute('x', end.x + 6); label.setAttribute('y', end.y + 3); }
  }
}
</script></body></html>`;
}

const browser = await chromium.launch();
for (const [key, c] of Object.entries(content)) {
  const htmlPath = `${here}Anna_Sevelova_CV_${key.toUpperCase()}.html`;
  await writeFile(htmlPath, html(c));
  const page = await browser.newPage();
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => {
    const limit = p.getBoundingClientRect().bottom;
    const lowest = Math.max(...[...p.querySelectorAll('.main > section, .side > section')].map((s) => s.getBoundingClientRect().bottom));
    return `page ${i + 1}: ${Math.round(limit - lowest)}px free`;
  }));
  console.log(key, overflow.join(', '));
  const pdfPath = `${here}Anna_Sevelova_CV_${key.toUpperCase()}.pdf`;
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: true, preferCSSPageSize: true });
  // The site serves the same files at /cv/… (see scripts/build.mjs).
  const siteCv = fileURLToPath(new URL('../../public/cv/', import.meta.url));
  await mkdir(siteCv, { recursive: true });
  await copyFile(pdfPath, `${siteCv}Anna_Sevelova_CV_${key.toUpperCase()}.pdf`);
  await page.close();
}
await browser.close();
