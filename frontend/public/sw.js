/*
 * RMDU Mobiles — Media & Asset Service Worker.
 *
 * Strategy:
 * - /assets/* (content-hashed Vite JS/CSS): cache-first (immutable).
 * - /media/*  (optimized videos, WebP posters, logos, audio): cache-first with
 *   proper HTTP Range (206 Partial Content) support so <video> plays and seeks
 *   instantaneously from local device storage.
 * - /api/* and HTML navigations: never intercepted, so live database edits and
 *   fresh deploys always take effect immediately (Vercel Edge CDN handles API
 *   caching).
 */

const CACHE_NAME = 'rmdu-media-v1';
const CACHE_PREFIX = 'rmdu-media-';
const MAX_MEDIA_BYTES = 25 * 1024 * 1024; // safety cap per file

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
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isCacheableStatic(url) {
  return url.pathname.startsWith('/assets/') || url.pathname.startsWith('/media/');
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
    // Suffix byte range: bytes=-500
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
  const cache = await caches.open(CACHE_NAME);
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

  // Range requests cannot be stored directly by the Cache API (206 is rejected);
  // pass through immediately so streaming starts without waiting for full download.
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

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || request.mode === 'navigate') return;
  if (!isCacheableStatic(url)) return;

  event.respondWith(handleStaticRequest(request));
});

async function warmUrls(urls) {
  if (!Array.isArray(urls) || !urls.length) return;
  const cache = await caches.open(CACHE_NAME);
  for (const raw of urls) {
    if (!raw || typeof raw !== 'string') continue;
    let url;
    try {
      url = new URL(raw, self.location.origin);
    } catch {
      continue;
    }
    if (url.origin !== self.location.origin || !isCacheableStatic(url)) continue;
    const key = new Request(url.href, { method: 'GET' });
    const existing = await cache.match(key);
    if (existing) continue;
    try {
      const response = await fetch(key, { credentials: 'same-origin' });
      if (response.ok && response.status === 200) {
        await cache.put(key, response);
      }
    } catch {
      // Ignore individual prefetch failures; live playback still fetches on demand.
    }
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'WARM_MEDIA') {
    event.waitUntil(warmUrls(data.urls));
  }
});
