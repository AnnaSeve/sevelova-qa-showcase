// Everything the build publishes for AI agents: Markdown versions of pages and the /.well-known/ discovery documents.
// They describe only what the site really serves.
import { createHash } from 'node:crypto';
import { NodeHtmlMarkdown } from 'node-html-markdown';
import { escapeHtml } from './html.mjs';

// Markdown keeps the readable content. Controls, drawings, live status text and anything marked
// data-markdown="skip" in the HTML are left out.
const notForReaders = ({ node }) => node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true' ||
  node.getAttribute('role') === 'status' || node.getAttribute('data-markdown') === 'skip' ? { ignore: true } : {};
const converter = new NodeHtmlMarkdown(
  { ignore: ['svg', 'button', 'dialog', 'noscript', 'form', 'label', 'script', 'style'], bulletMarker: '-' },
  {
    ...Object.fromEntries(['div', 'p', 'span', 'dl', 'section'].map((tag) => [tag, notForReaders])),
    // A <summary> is a disclosure's title. Its parts (project, then context) read as one bold line.
    summary: { prefix: '**', postfix: '**', surroundingNewlines: 2 },
    span: (context) => notForReaders(context).ignore ? { ignore: true }
      : context.parent?.tagName === 'SUMMARY' && context.node.nextElementSibling ? { postfix: ' — ' } : {}
  }
);

/**
 * Converts a page's <main> to Markdown with YAML front matter.
 * `fills` swaps placeholders that the browser fills with script for the content they would show.
 */
export function pageMarkdown({ html, title, description, url, fills = [] }) {
  let main = /<main[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1];
  if (!main) throw new Error(`Build: <main> not found for ${url}`);
  for (const [placeholder, content] of fills) {
    if (!main.includes(placeholder)) throw new Error(`Build: ${placeholder} not found for ${url}`);
    main = main.replace(placeholder, () => content);
  }
  // Headings use <br> for layout only. A Markdown heading must stay on one line.
  main = main.replace(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1>/g, (_, tag, attributes, content) =>
    `<${tag}${attributes}>${content.replace(/<br\s*\/?>/g, ' ')}</${tag}>`);
  const front = ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `url: ${url}`, '---'];
  return `${front.join('\n')}\n\n${converter.translate(main).trim()}\n`;
}

/** What the Skills page shows once its script has loaded the starters and the catalogue. */
export function skillsPageFills({ categories, skills, presets }) {
  const skillNames = new Map(Object.values(skills).flat().map(([id, name]) => [id, name]));
  const starters = presets.map(({ name, description, skills: ids }) => `<li><strong>${escapeHtml(name)}</strong>: ${escapeHtml(description)}
    Includes: ${ids.map((id) => escapeHtml(skillNames.get(id) ?? id)).join(', ')}.</li>`);
  const catalogue = Object.entries(categories).map(([category, heading]) => `<h3>${escapeHtml(heading)}</h3><ul>${
    skills[category].map(([, name, description]) => `<li><strong>${escapeHtml(name)}</strong>: ${escapeHtml(description ?? '')}</li>`).join('')
  }</ul>`);
  return [
    ['<p id="presets-status" role="status">Loading shortlist starters…</p>', `<ul>${starters.join('')}</ul>`],
    ['<div class="cards" id="skills"></div>', `<h2>Skills catalogue</h2>${catalogue.join('')}`]
  ];
}

/**
 * The /.well-known/ documents: an RFC 9727 API catalog, an agent skills index for one SKILL.md,
 * and an ARD AI catalog that points at both. Returns [path, asset] entries for the Worker.
 */
export function discoveryAssets({ siteUrl, skillPath, skillSource, apis, readmeDocs }) {
  const skillName = /^name: (.+)$/m.exec(skillSource)?.[1];
  const skillDescription = /^description: (.+)$/m.exec(skillSource)?.[1];
  if (!skillName || !skillDescription) throw new Error(`Build: name or description missing in ${skillPath}`);
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const apiCatalogUrl = siteUrl('/.well-known/api-catalog');
  const apiUrls = apis.map((path) => siteUrl(path));
  const docs = [{ href: siteUrl(skillPath), type: 'text/markdown' }, { href: readmeDocs, type: 'text/html' }];

  return [
    ['/.well-known/api-catalog', {
      type: 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
      body: json({
        linkset: [
          { anchor: apiCatalogUrl, item: apiUrls.map((href) => ({ href, type: 'application/json' })) },
          ...apiUrls.map((anchor) => ({ anchor, 'service-doc': docs }))
        ]
      })
    }],
    ['/.well-known/agent-skills/index.json', {
      type: 'application/json',
      body: json({
        $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
        skills: [{
          name: skillName,
          type: 'skill-md',
          description: skillDescription,
          url: skillPath,
          digest: `sha256:${createHash('sha256').update(skillSource).digest('hex')}`
        }]
      })
    }],
    ['/.well-known/ai-catalog.json', {
      type: 'application/json',
      body: json({
        // The ai-catalog data model version from the ARD draft's examples.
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
            identifier: `urn:air:sevelova.dev:skill:${skillName}`,
            displayName: 'Using the sevelova.dev APIs',
            description: skillDescription,
            type: 'text/markdown',
            url: siteUrl(skillPath),
            representativeQueries: ['How do I search Anna Ševelová’s skills?', 'How do I get a Trailhead hike itinerary?']
          }
        ]
      })
    }]
  ];
}
