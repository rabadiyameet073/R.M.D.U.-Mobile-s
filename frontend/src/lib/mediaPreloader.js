/**
 * Order in which pictures and background videos are downloaded.
 *
 * The clip a visitor is looking at comes first and gets the whole connection.
 * Posters (8–75 KB) load straight away because they are what every section shows
 * until its clip plays. The other clips are fetched afterwards, one after the
 * other, into the service worker's cache, so they are already on the device when
 * the visitor scrolls or opens a category. Reduced motion, Data Saver and 2G/3G
 * connections skip that last step: a clip then loads when its section comes near.
 */

const requested = new Set();

const LOCAL_VIDEO_RE = /^(\/media\/)(.+)\.(mp4|webm)(\?.*)?$/i;
const PRIORITY_WAIT_MS = 8000;

let markPriorityReady;
const priorityReady = new Promise((resolve) => {
  markPriorityReady = resolve;
});

/** Called by the page's main clip once it can play to the end without stalling. */
export function priorityMediaReady() {
  markPriorityReady();
}

/** Resolves when the main clip has what it needs, or after 8 s on a slow line. */
let priorityDeadline = null;
export function whenPriorityMediaReady() {
  priorityDeadline ||= new Promise((resolve) => {
    window.setTimeout(resolve, PRIORITY_WAIT_MS);
  });
  return Promise.race([priorityReady, priorityDeadline]);
}

/**
 * Derive the bundled WebP poster URL for any local `/media/<name>.mp4` clip.
 * Returns null for external URLs (e.g. Supabase Storage uploads), which supply
 * their own `cover_image_url`.
 */
export function posterUrlForVideo(src) {
  if (!src || typeof src !== 'string') return null;
  let pathname = src;
  try {
    if (/^https?:\/\//i.test(src)) {
      const parsed = new URL(src);
      if (typeof window !== 'undefined' && parsed.origin !== window.location.origin) {
        return null;
      }
      pathname = parsed.pathname;
    }
  } catch {
    return null;
  }
  const match = LOCAL_VIDEO_RE.exec(pathname);
  if (!match) return null;
  // Preserve encoding cleanly (e.g. "gaming guru.mp4" or "gaming%20guru.mp4").
  const rawStem = match[2];
  let decodedStem = rawStem;
  try {
    decodedStem = decodeURIComponent(rawStem);
  } catch {
    decodedStem = rawStem;
  }
  return `/media/posters/${encodeURIComponent(decodedStem)}.webp`;
}

function shouldSkipVideoPrefetch() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  const conn = navigator.connection;
  return Boolean(conn?.saveData) || /(^|-)[23]g$/.test(conn?.effectiveType || '');
}

function runWhenIdle(fn, timeout) {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout });
  } else {
    window.setTimeout(fn, 250);
  }
}

function preloadImage(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
}

/** Hand URLs to the service worker (production only; `ready` never settles without one). */
function storeInBackground(urls) {
  if (!urls.length || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage({ type: 'WARM_MEDIA', urls }))
    .catch(() => {});
}

export function warmMediaAssets(videoUrls = [], { extraImages = [] } = {}) {
  if (typeof window === 'undefined') return;

  const fresh = (urls) =>
    [...new Set(urls.filter(Boolean))].filter((url) => {
      if (requested.has(url)) return false;
      requested.add(url);
      return true;
    });

  const images = fresh([...videoUrls.map(posterUrlForVideo), ...extraImages]);
  images.forEach(preloadImage);

  const videos = shouldSkipVideoPrefetch() ? [] : fresh(videoUrls);
  if (!images.length && !videos.length) return;

  whenPriorityMediaReady().then(() =>
    runWhenIdle(() => storeInBackground([...images, ...videos]), 2500),
  );
}

export function registerMediaServiceWorker() {
  if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  const register = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  };
  if (document.readyState === 'complete') runWhenIdle(register, 300);
  else window.addEventListener('load', () => runWhenIdle(register, 300), { once: true });
}
