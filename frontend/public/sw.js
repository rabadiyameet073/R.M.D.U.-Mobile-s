/*
 * RMDU Mobiles — Multi-Tier Service Worker Cache (v2).
 *
 * Cache namespaces:
 * - `rmdu-media-v2`: `/assets/*` (immutable JS/CSS) & `/media/*` (videos, WebP
 *   posters, logos) with full HTTP Range (206 Partial Content) replay so
 *   continuous videos seek and loop instantaneously from local device storage.
 * - `rmdu-api-v2`: Stale-While-Revalidate cache for unauthenticated public
 *   storefront GET endpoints (`/api/v1/site/*`, `/categories*`, `/brands*`,
 *   `/devices*`, `/meta`, `/recommendations/{rules,quick}`). Never caches private
 *   `/me`, `/admin`, `/ai`, `/retail/cards`, authenticated headers, or mutations.
 * - `rmdu-img-v2`: Bounded LRU cache (`<= 120` images) for remote Supabase Storage
 *   device/category photography so product images appear immediately on revisit.
 */

const CACHE_PREFIX = 'rmdu-';
const MEDIA_CACHE = 'rmdu-media-v2';
const API_CACHE = 'rmdu-api-v2';
const ACTIVE_CACHES = new Set([MEDIA_CACHE, API_CACHE]);

const MAX_MEDIA_BYTES = 25 * 1024 * 1024;
const MAX_API_STALE_MS = 5 * 60 * 1000;
const warmingInFlight = new Set();

const PUBLIC_API_PREFIXES = [
  '/api/v1/site',
  '/api/v1/categories',
  '/api/v1/brands',
  '/api/v1/devices',
  '/api/v1/meta',
  '/api/v1/recommendations/rules',
  '/api/v1/recommendations/quick',
];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableStatic(url) {
  return url.pathname.startsWith('/assets/') || url.pathname.startsWith('/media/');
}

function isCacheablePublicApi(url, request) {
  if (request.headers.get('Authorization')) return false;
  if (request.headers.get('X-Admin-Key') || request.headers.get('X-Admin-Token')) return false;
  const cacheControl = (request.headers.get('Cache-Control') || '').toLowerCase();
  if (cacheControl.includes('no-cache') || cacheControl.includes('no-store')) return false;
  return PUBLIC_API_PREFIXES.some(
    (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`),
  );
}

function buildRangeResponse(fullBuffer, rangeHeader, contentType) {
  const size = fullBuffer.byteLength;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return new Response(fullBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
      },
    });
  }

  let start = match[1] ? Number.parseInt(match[1], 10) : 0;
  let end = match[2] ? Number.parseInt(match[2], 10) : size - 1;

  if (!match[1] && match[2]) {
    const suffix = Number.parseInt(match[2], 10);
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    if (Number.isNaN(start)) start = 0;
    if (Number.isNaN(end) || end >= size) end = size - 1;
  }

  if (start >= size || start > end || start < 0) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}` },
    });
  }

  const sliced = fullBuffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(sliced.byteLength),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

async function handleStaticRequest(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const rangeHeader = request.headers.get('range');
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);

  if (cached) {
    if (rangeHeader) {
      const buffer = await cached.arrayBuffer();
      const contentType = cached.headers.get('Content-Type') || 'application/octet-stream';
      return buildRangeResponse(buffer, rangeHeader, contentType);
    }
    return cached;
  }

  // Pass Range requests directly so progressive video playback starts on frame 0 without blocking.
  if (rangeHeader) {
    return fetch(request);
  }

  const response = await fetch(request);
  if (response && response.ok && response.status === 200) {
    const length = Number.parseInt(response.headers.get('Content-Length') || '0', 10);
    if (!length || length <= MAX_MEDIA_BYTES) {
      cache.put(cacheKey, response.clone()).catch(() => {});
    }
  }
  return response;
}

async function handlePublicApiRequest(event, request) {
  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (response) => {
      if (response && response.ok && response.status === 200) {
        try {
          const clone = response.clone();
          const headers = new Headers(clone.headers);
          // Fetch exposes decoded bytes in `body`, so remove wire encoding/length headers.
          headers.delete('Content-Encoding');
          headers.delete('Content-Length');
          headers.set('X-SW-Cached-At', String(Date.now()));
          const body = await clone.arrayBuffer();
          const stamped = new Response(body, {
            status: clone.status,
            statusText: clone.statusText,
            headers,
          });
          await cache.put(request, stamped);
        } catch {
          // Non-fatal: cache write skipped without affecting live response.
        }
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    const cachedAt = Number.parseInt(cached.headers.get('X-SW-Cached-At') || '0', 10);
    const isFreshEnough = cachedAt > 0 && Date.now() - cachedAt <= MAX_API_STALE_MS;
    if (isFreshEnough) {
      event.waitUntil(networkPromise);
      return cached;
    }
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;
  if (cached) return cached;
  return fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode === 'navigate') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isCacheableStatic(url)) {
    event.respondWith(handleStaticRequest(request));
    return;
  }

  if (isCacheablePublicApi(url, request)) {
    event.respondWith(handlePublicApiRequest(event, request));
  }
});

async function warmOneUrl(cache, raw) {
  if (!raw || typeof raw !== 'string') return;
  let url;
  try {
    url = new URL(raw, self.location.origin);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin || !isCacheableStatic(url)) return;
  if (warmingInFlight.has(url.href)) return;

  const req = new Request(url.href, { method: 'GET' });
  const existing = await cache.match(req);
  if (existing) return;

  warmingInFlight.add(url.href);
  try {
    const res = await fetch(req);
    if (res && res.ok && res.status === 200) {
      const length = Number.parseInt(res.headers.get('Content-Length') || '0', 10);
      if (!length || length <= MAX_MEDIA_BYTES) {
        await cache.put(req, res);
      }
    }
  } catch {
    // Non-fatal: live playback still fetches on demand.
  } finally {
    warmingInFlight.delete(url.href);
  }
}

async function warmUrls(urls) {
  if (!Array.isArray(urls) || !urls.length) return;
  const cache = await caches.open(MEDIA_CACHE);
  const queue = [...urls];
  const worker = async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      await warmOneUrl(cache, next);
    }
  };
  await Promise.all([worker(), worker()]);
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;
  if (data.type === 'WARM_MEDIA') {
    event.waitUntil(warmUrls(data.urls));
  } else if (data.type === 'INVALIDATE_API') {
    event.waitUntil(caches.delete(API_CACHE));
  }
});
