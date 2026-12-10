/*
 * RMDU Mobiles: service worker for /media.
 *
 * Keeps the background videos, their posters, the logos and the fonts on the
 * visitor's device, and answers the byte ranges a <video> asks for from that
 * copy, so clips start and loop without the network after the first visit.
 *
 * Everything else is left to a better-suited cache on purpose:
 * - /assets/* is content-hashed and `immutable`, so the browser's own cache
 *   already keeps it, and a new release never meets an old file here.
 * - The public API is cached in the page (src/lib/useApi.js) and at the CDN. A
 *   third copy here made an admin edit take two or three reloads to appear.
 *
 * /media filenames are stable, so a stored file older than a day is re-checked
 * in the background and the newer version is used on the next request.
 */

const CACHE_PREFIX = 'rmdu-';
const MEDIA_CACHE = 'rmdu-media-v3';
const STORED_AT = 'X-SW-Stored-At';
const RECHECK_AFTER_MS = 24 * 60 * 60 * 1000;
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

const inFlight = new Set();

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
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== MEDIA_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isMedia(url) {
  return url.origin === self.location.origin && url.pathname.startsWith('/media/');
}

async function store(cache, href, response) {
  if (!response || response.status !== 200) return;
  // The SPA answers an unknown path with index.html; never keep that as a file.
  if ((response.headers.get('Content-Type') || '').includes('text/html')) return;
  if (Number(response.headers.get('Content-Length') || 0) > MAX_MEDIA_BYTES) return;
  const headers = new Headers(response.headers);
  headers.set(STORED_AT, String(Date.now()));
  await cache.put(href, new Response(await response.blob(), { status: 200, headers }));
}

/** Download one file into the cache, unless a recent copy is already there. */
async function keep(cache, href) {
  if (inFlight.has(href)) return;
  inFlight.add(href);
  try {
    const existing = await cache.match(href);
    if (existing && Date.now() - Number(existing.headers.get(STORED_AT) || 0) < RECHECK_AFTER_MS) return;
    // `no-cache` revalidates: an unchanged file costs one small 304 answer.
    await store(cache, href, await fetch(href, existing ? { cache: 'no-cache' } : undefined));
  } catch {
    // Offline or interrupted: the page still loads the file on demand.
  } finally {
    inFlight.delete(href);
  }
}

function rangeResponse(blob, rangeHeader, contentType) {
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes' };
  if (!match || (!match[1] && !match[2])) {
    return new Response(blob, { headers: { ...headers, 'Content-Length': String(size) } });
  }
  let start;
  let end = size - 1;
  if (match[1]) {
    start = Number(match[1]);
    if (match[2]) end = Math.min(Number(match[2]), size - 1);
  } else {
    start = Math.max(size - Number(match[2]), 0);
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${size}`,
    },
  });
}

async function answer(event, request) {
  const cache = await caches.open(MEDIA_CACHE);
  const range = request.headers.get('range');
  const cached = await cache.match(request.url);

  if (cached) {
    event.waitUntil(keep(cache, request.url));
    if (!range) return cached;
    const contentType = cached.headers.get('Content-Type') || 'application/octet-stream';
    return rangeResponse(await cached.blob(), range, contentType);
  }

  // First play of a clip: stream it from the network, do not wait for a full copy.
  if (range) return fetch(request);

  const response = await fetch(request);
  event.waitUntil(store(cache, request.url, response.clone()).catch(() => {}));
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode === 'navigate') return;
  if (isMedia(new URL(request.url))) event.respondWith(answer(event, request));
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'WARM_MEDIA' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.map((raw) => new URL(raw, self.location.origin)).filter(isMedia);
  event.waitUntil(
    caches.open(MEDIA_CACHE).then(async (cache) => {
      // One at a time, so a visitor's own requests always have the connection.
      for (const url of urls) await keep(cache, url.href);
    }),
  );
});
