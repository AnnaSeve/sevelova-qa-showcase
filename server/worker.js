import { securityHeaders, transportSecurity } from './security-headers.js';
import { assets, portfolioPages } from 'site:assets';
import { hikesById, summaries } from './hikes.js';
import { json, unsupported } from './http.js';
import { getPortfolioCatalogue } from './portfolio-catalog.js';
import { sendPortfolioMessage } from './portfolio-contact.js';
import { availableHikes, releaseExpired, reservationApi, session } from './reservations.js';

const pagePaths = new Set(['/trailhead', '/trailhead/about', '/trailhead/contact']);
const legacyTrailheadPaths = new Set(['/about', '/contact']);
// Photos were renamed to descriptive filenames. Old URLs may already be indexed or shared.
const renamedFiles = new Map([
  ['/anna-portrait.webp', '/anna-sevelova-with-geralt-blue-tongued-skink.webp'],
  ['/anna-about.webp', '/anna-sevelova-qa-engineer-portrait.webp']
]);
async function getApiResponse(request, env, path, method) {
  if (path === '/api/portfolio/contact') return sendPortfolioMessage(request, env);
  if (path === '/api/portfolio/presets' || path === '/api/portfolio/skills' || path.startsWith('/api/portfolio/skills/')) {
    return getPortfolioCatalogue(request);
  }
  const db = env?.DB;
  const origin = request.headers.get('Origin');
  if (method !== 'GET' && method !== 'HEAD' && origin && origin !== new URL(request.url).origin) {
    return json({ error: 'origin_not_allowed' }, 403);
  }
  if (path === '/api/session') return session(request, db, method);
  if (path === '/api/reservations' || path.startsWith('/api/reservations/')) {
    return reservationApi(request, db, path, method);
  }
  const hikePath = path === '/api/hikes' || path.startsWith('/api/hikes/');
  if (!hikePath) return json({ error: 'not_found' }, 404);
  if (method !== 'GET' && method !== 'HEAD') return unsupported('GET, HEAD');
  if (path === '/api/hikes') return json(summaries.map(await availableHikes(db)));

  const id = /^\/api\/hikes\/([a-z0-9-]+)$/.exec(path)?.[1];
  const hike = hikesById.get(id);
  return hike ? json((await availableHikes(db))(hike)) : json({ error: 'not_found' }, 404);
}

// Static files from Workers assets get the same baseline headers as everything else.
// Font files never change under the same name, so browsers can keep them for a year. Without this,
// every page load revalidated them, text flashed in a fallback font and the header changed width.
function withStaticHeaders(response, pathname) {
  const result = new Response(response.body, response);
  result.headers.set('X-Content-Type-Options', 'nosniff');
  result.headers.set('Strict-Transport-Security', transportSecurity);
  if (pathname.startsWith('/fonts/')) {
    result.headers.set('Cache-Control', pathname.endsWith('.woff2')
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=86400');
  }
  return result;
}

/** True when the client explicitly asks for Markdown and doesn't prefer HTML over it. Browsers never list text/markdown. */
function wantsMarkdown(request) {
  const quality = new Map();
  for (const range of (request.headers.get('Accept') ?? '').split(',')) {
    const [type, ...parameters] = range.split(';').map((part) => part.trim().toLowerCase());
    const q = parameters.find((parameter) => parameter.startsWith('q='));
    quality.set(type, q ? Number(q.slice(2)) : 1);
  }
  const markdown = quality.get('text/markdown') ?? 0;
  return markdown > 0 && markdown >= (quality.get('text/html') ?? 0);
}

// RFC 8288 Link header pointing agents at the API catalog (RFC 9727 asks for it on the catalog itself too).
const apiCatalogLink = '</.well-known/api-catalog>; rel="api-catalog"';

/** One preferred URL per page: no trailing slash (except the Speedrun folder) and no /index.html. */
function preferredPath(pathname) {
  if (pathname === '/index.html') return '/trailhead';
  if (pathname === '/python-speedrun') return '/python-speedrun/';
  if (pathname.length > 1 && pathname.endsWith('/') && pathname !== '/python-speedrun/') return pathname.replace(/\/+$/, '');
  return pathname;
}

export default {
  async scheduled(_event, env) {
    await releaseExpired(env.DB);
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.sevelova.dev') {
      url.host = 'sevelova.dev';
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    const { pathname } = url;
    const method = request.method;
    let response;

    if (pathname.startsWith('/api/')) {
      try {
        response = await getApiResponse(request, env, pathname, method);
      } catch (error) {
        console.error(error);
        response = json({ error: 'service_unavailable' }, 503);
      }
    } else if (method === 'GET' || method === 'HEAD') {
      const preferred = renamedFiles.get(pathname) ?? preferredPath(pathname);
      if (preferred !== pathname) {
        url.pathname = preferred;
        return Response.redirect(url, 308);
      }
      const hikeId = /^\/hikes\/([^/]+)$/.exec(pathname)?.[1];
      const page = pathname;
      if (legacyTrailheadPaths.has(page)) {
        const url = new URL(request.url);
        url.pathname = `/trailhead${page}`;
        return Response.redirect(url, 308);
      }
      const isInfoPage = pagePaths.has(page);
      const missingHike = hikeId && !hikesById.has(hikeId);
      const assetPath = isInfoPage || hikeId ? '/index.html'
        : pathname === '/python-speedrun/' ? '/python-speedrun/index.html' : pathname;
      const asset = missingHike ? undefined : portfolioPages.get(page) ?? assets.get(assetPath);
      if (!asset && env?.ASSETS && !missingHike) {
        const staticResponse = await env.ASSETS.fetch(request);
        if (staticResponse.status !== 404) return withStaticHeaders(staticResponse, pathname);
      }
      const content = asset ?? portfolioPages.get(null);
      const markdown = asset?.markdown && wantsMarkdown(request);
      const body = markdown ? asset.markdown
        : content.binary ? Uint8Array.from(atob(content.body), (byte) => byte.charCodeAt(0)) : content.body;
      response = new Response(body, {
        status: asset ? 200 : 404,
        headers: securityHeaders(markdown ? 'text/markdown; charset=utf-8' : content.type, assetPath, content.badgeScriptHash)
      });
      if (asset?.markdown) response.headers.set('Vary', 'Accept');
      if (asset && pathname.startsWith('/fonts/')) response = withStaticHeaders(response, pathname);
      if (pathname === '/' || pathname === '/.well-known/api-catalog') response.headers.set('Link', apiCatalogLink);
      // Discovery documents are public metadata that agents may fetch from any origin.
      if (asset && pathname.startsWith('/.well-known/')) response.headers.set('Access-Control-Allow-Origin', '*');
    } else {
      response = new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    return method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  }
};
