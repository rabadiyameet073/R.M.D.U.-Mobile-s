/**
 * Progressive media preloader & Service Worker registration.
 *
 * Keeps above-the-fold frames instantaneous and warms the remaining site videos
 * and WebP posters during idle time after initial render — respecting
 * `prefers-reduced-motion`, Data Saver (`saveData`), and slow 2G connections.
 */

const warmedUrls = new Set();
let swReadySent = false;

const LOCAL_VIDEO_RE = /^(\/media\/)(.+)\.(mp4|webm)(\?.*)?$/i;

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

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function shouldSkipVideoPrefetch() {
  if (typeof navigator === 'undefined') return true;
  if (prefersReducedMotion()) return true;
  const conn = navigator.connection;
  if (conn?.saveData) return true;
  if (conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') return true;
  return false;
}

function runWhenIdle(fn, timeout = 1500) {
  if (typeof window === 'undefined') return;
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout });
  } else {
    window.setTimeout(fn, 250);
  }
}

export function preloadImage(src, { highPriority = false } = {}) {
  if (typeof Image === 'undefined' || !src || warmedUrls.has(src)) return;
  warmedUrls.add(src);
  const img = new Image();
  img.decoding = 'async';
  if (highPriority) {
    try {
      img.fetchPriority = 'high';
    } catch {
      // Ignore on browsers without fetchPriority property.
    }
  }
  img.src = src;
}

function sendToServiceWorker(urls) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !urls.length) {
    return false;
  }
  const controller = navigator.serviceWorker.controller;
  if (controller) {
    controller.postMessage({ type: 'WARM_MEDIA', urls });
    return true;
  }
  if (!swReadySent) {
    swReadySent = true;
    navigator.serviceWorker.ready
      .then((reg) => {
        if (reg.active) {
          reg.active.postMessage({ type: 'WARM_MEDIA', urls: Array.from(warmedUrls) });
        }
      })
      .catch(() => {});
  }
  return false;
}

async function fetchQueue(urls, concurrency = 2) {
  let index = 0;
  const worker = async () => {
    while (index < urls.length) {
      const url = urls[index];
      index += 1;
      try {
        await fetch(url, { credentials: 'same-origin' });
      } catch {
        // Non-fatal: the <video> element still loads on demand if prefetch fails.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
}

/**
 * Warm posters immediately and sequentially prefetch site/category videos so
 * scrolling down or navigating to any category plays immediately on frame 0.
 */
export function warmMediaAssets(
  videoUrls = [],
  { priorityVideos = [], extraImages = [], cacheOnlyViaSw = false } = {},
) {
  if (typeof window === 'undefined') return;

  const uniquePriority = [...new Set(priorityVideos.filter(Boolean))];
  const uniqueVideos = [...new Set(videoUrls.filter(Boolean))].filter(
    (url) => !uniquePriority.includes(url),
  );
  const allVideos = [...uniquePriority, ...uniqueVideos];

  const posters = [...new Set(allVideos.map(posterUrlForVideo).filter(Boolean))];
  const images = [...new Set([...posters, ...extraImages.filter(Boolean)])];

  // Tiny WebP posters load immediately so no section or card ever flashes black.
  images.forEach((src, i) => preloadImage(src, { highPriority: i === 0 }));

  if (shouldSkipVideoPrefetch()) {
    sendToServiceWorker(images);
    return;
  }

  const freshPriority = uniquePriority.filter((url) => !warmedUrls.has(url));
  const freshBackground = uniqueVideos.filter((url) => !warmedUrls.has(url));

  freshPriority.forEach((url) => warmedUrls.add(url));
  freshBackground.forEach((url) => warmedUrls.add(url));

  // When `continuous` <video> tags are already downloading the live streams,
  // only queue URLs into the Service Worker cache so we never double-fetch
  // against active playback on the first visit.
  if (cacheOnlyViaSw) {
    runWhenIdle(() => {
      sendToServiceWorker([...freshPriority, ...freshBackground, ...images]);
    }, 2500);
    return;
  }

  if (freshPriority.length) {
    if (!sendToServiceWorker([...freshPriority, ...images])) {
      fetchQueue(freshPriority, 1);
    }
  } else if (images.length) {
    sendToServiceWorker(images);
  }

  if (freshBackground.length) {
    runWhenIdle(() => {
      if (!sendToServiceWorker(freshBackground)) {
        fetchQueue(freshBackground, 2);
      }
    }, 1800);
  }
}

export function registerMediaServiceWorker() {
  if (
    !import.meta.env.PROD ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }
  const register = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => {
        navigator.serviceWorker.ready
          .then((reg) => {
            if (reg.active && warmedUrls.size > 0) {
              reg.active.postMessage({ type: 'WARM_MEDIA', urls: Array.from(warmedUrls) });
            }
          })
          .catch(() => {});
      })
      .catch(() => {});
  };
  if (document.readyState === 'complete') {
    runWhenIdle(register, 2000);
  } else {
    window.addEventListener('load', () => runWhenIdle(register, 2000), { once: true });
  }
}
