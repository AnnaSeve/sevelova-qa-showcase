import { securityHeaders } from './security-headers.js';
import { assets, portfolioPages } from 'site:assets';
import { hikesById, summaries } from './hikes.js';
import { json, unsupported } from './http.js';
import { getPortfolioCatalogue } from './portfolio-catalog.js';
import { sendPortfolioMessage } from './portfolio-contact.js';
import { availableHikes, reservationApi, session } from './reservations.js';

const pagePaths = new Set(['/trailhead', '/trailhead/about', '/trailhead/contact']);
const legacyTrailheadPaths = new Set(['/about', '/contact']);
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
  if (method !== 'GET' && method !== 'HEAD') return unsupported('GET, HEAD');
  if (path === '/api/hikes') return json(summaries.map(await availableHikes(db)));

  const id = /^\/api\/hikes\/([a-z0-9-]+)$/.exec(path)?.[1];
  const hike = hikesById.get(id);
  return hike ? json((await availableHikes(db))(hike)) : json({ error: 'not_found' }, 404);
}

// Font files never change under the same name, so browsers can keep them for a year. Without this,
// every page load revalidated them, text flashed in a fallback font and the header changed width.
function withFontCaching(response, pathname) {
  const cached = new Response(response.body, response);
  cached.headers.set('Cache-Control', pathname.endsWith('.woff2')
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=86400');
  return cached;
}

export default {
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
      const hikeId = /^\/hikes\/([^/]+)\/?$/.exec(pathname)?.[1];
      const page = pathname.replace(/\/$/, '') || '/';
      if (pathname === '/python-speedrun') {
        const url = new URL(request.url);
        url.pathname += '/';
        return Response.redirect(url, 308);
      }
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
        if (staticResponse.ok && pathname.startsWith('/fonts/')) return withFontCaching(staticResponse, pathname);
        if (staticResponse.status !== 404) return staticResponse;
      }
      const content = asset ?? portfolioPages.get(null);
      const body = content.binary ? Uint8Array.from(atob(content.body), (byte) => byte.charCodeAt(0)) : content.body;
      response = new Response(body, {
        status: asset ? 200 : 404,
        headers: securityHeaders(content.type, assetPath, content.badgeScriptHash)
      });
      if (asset && pathname.startsWith('/fonts/')) response = withFontCaching(response, pathname);
    } else {
      response = new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    return method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  }
};
