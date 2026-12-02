const pagePaths = new Set(['/trailhead', '/trailhead/about', '/trailhead/contact']);
const legacyTrailheadPaths = new Set(['/about', '/contact']);
const hikesById = new Map(hikes.map((hike) => [hike.id, hike]));
const summaries = hikes.map(({ id, name, region, difficulty, distance, price, capacity, description }) => ({
  id, name, region, difficulty, distance, price, capacity, description
}));

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function unsupported(methods) {
  return json({ error: 'method_not_allowed' }, 405, { Allow: methods });
}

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

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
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
      const content = asset ?? portfolioPages.get(null);
      let body = content.body;
      if (content.binary) body = Uint8Array.from(atob(body), (byte) => byte.charCodeAt(0));
      else if (content.type.startsWith('text/html')) {
        body = body.replaceAll('__PORTFOLIO_SOCIAL_IMAGE__', new URL('/portfolio-social.jpg', request.url).href);
      }
      response = new Response(body, {
        status: asset ? 200 : 404,
        headers: { 'Content-Type': content.type, 'Cache-Control': 'no-store' }
      });
    } else {
      response = new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    return method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  }
};
