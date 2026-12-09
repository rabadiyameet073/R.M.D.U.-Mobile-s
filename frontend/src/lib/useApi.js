/**
 * Stale-While-Revalidate (SWR) fetch hook for the public catalog API.
 *
 * Keeps storefront navigation instantaneous (0 ms on back/forward and repeat
 * route visits) while keeping live database data fresh:
 * - Strict allowlist: ONLY public, unauthenticated read endpoints are stored
 *   (`/site/*`, `/categories*`, `/brands*`, `/devices*`, `/meta`,
 *   `/recommendations/rules`, `/recommendations/quick`). Private, admin, AI, and
 *   retail card routes never touch client storage.
 * - Memory LRU (`<= 120` keys) + compact `sessionStorage` hydration (`<= 32` keys)
 *   with automatic invalidation when mutations succeed via `api.js` and sync
 *   notifications to the Service Worker (`INVALIDATE_API`).
 * - Concurrent request deduplication so sibling mounts share one HTTP call.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { apiGet, registerMutationInvalidator } from './api';

const FRESH_TTL_MS = 25 * 1000; // aligned with backend `max-age=30`
const MAX_STALE_MS = 5 * 60 * 1000; // serve cached immediately & revalidate silently up to 5m
const MAX_MEMORY_ENTRIES = 120;
const SESSION_PREFIX = 'rmdu_swr_v1:';
const SESSION_MAX_BYTES = 180 * 1024;
const PREFETCH_TTL_MS = 15000;

const PUBLIC_CACHE_RE =
  /^\/(site(\/|$)|categories(\/|$)|brands(\/|$)|devices(\/|$)|meta$|recommendations\/(rules|quick)$)/;

const swrCache = new Map(); // key -> { data, cachedAt }
const inflightRequests = new Map(); // key -> { promise }
const bootPrefetches = new Map(); // legacy short-lived prefetch queue fallback

function isCacheablePublicPath(path) {
  return typeof path === 'string' && PUBLIC_CACHE_RE.test(path);
}

function stableKey(params) {
  if (!params) return '';
  const keys = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort();
  if (!keys.length) return '';
  return JSON.stringify(keys.map((key) => [key, params[key]]));
}

function requestKey(path, params) {
  return `${path}::${stableKey(params)}`;
}

function readSessionEntry(key) {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.cachedAt !== 'number' || !('data' in parsed)) return null;
    if (Date.now() - parsed.cachedAt > MAX_STALE_MS) {
      window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSessionEntry(key, entry) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length > SESSION_MAX_BYTES) return;
    window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, serialized);
  } catch {
    // Ignore storage quota / private browsing errors cleanly.
  }
}

function getCachedEntry(key, path) {
  if (!isCacheablePublicPath(path)) return null;
  const mem = swrCache.get(key);
  const now = Date.now();
  if (mem) {
    if (now - mem.cachedAt <= MAX_STALE_MS) {
      // Refresh LRU order
      swrCache.delete(key);
      swrCache.set(key, mem);
      return { ...mem, fresh: now - mem.cachedAt <= FRESH_TTL_MS };
    }
    swrCache.delete(key);
  }
  const persisted = readSessionEntry(key);
  if (persisted) {
    setMemoryEntry(key, persisted);
    return { ...persisted, fresh: now - persisted.cachedAt <= FRESH_TTL_MS };
  }
  return null;
}

function setMemoryEntry(key, entry) {
  if (swrCache.has(key)) swrCache.delete(key);
  while (swrCache.size >= MAX_MEMORY_ENTRIES) {
    const oldest = swrCache.keys().next().value;
    if (oldest === undefined) break;
    swrCache.delete(oldest);
  }
  swrCache.set(key, entry);
}

function setCachedEntry(key, path, data) {
  if (!isCacheablePublicPath(path) || data === undefined) return;
  const entry = { data, cachedAt: Date.now() };
  setMemoryEntry(key, entry);
  writeSessionEntry(key, entry);
}

export function invalidateApiCache(prefix = '') {
  const norm = typeof prefix === 'string' ? prefix : '';
  for (const key of Array.from(swrCache.keys())) {
    if (!norm || key.startsWith(norm)) swrCache.delete(key);
  }
  for (const key of Array.from(bootPrefetches.keys())) {
    if (!norm || key.startsWith(norm)) bootPrefetches.delete(key);
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      for (const storageKey of Object.keys(window.sessionStorage)) {
        if (!storageKey.startsWith(SESSION_PREFIX)) continue;
        const innerKey = storageKey.slice(SESSION_PREFIX.length);
        if (!norm || innerKey.startsWith(norm)) {
          window.sessionStorage.removeItem(storageKey);
        }
      }
    } catch {
      // Ignore storage access errors cleanly.
    }
  }
  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'INVALIDATE_API', prefix: norm });
  }
}

registerMutationInvalidator(() => invalidateApiCache(''));

function fetchShared(key, path, params, { bypassCache = false } = {}) {
  if (!bypassCache) {
    const existing = inflightRequests.get(key);
    if (existing) return existing;
  }

  const headers = bypassCache ? { 'Cache-Control': 'no-cache' } : undefined;
  const promise = apiGet(path, { params, headers })
    .then((data) => {
      setCachedEntry(key, path, data);
      return data;
    })
    .finally(() => {
      if (inflightRequests.get(key) === promise) {
        inflightRequests.delete(key);
      }
    });

  if (!bypassCache) {
    inflightRequests.set(key, promise);
  }
  return promise;
}

export function prefetchApi(path, { params } = {}) {
  if (!path) return;
  const key = requestKey(path, params);
  const cached = getCachedEntry(key, path);
  if (cached && cached.fresh) return;

  if (!isCacheablePublicPath(path)) {
    if (bootPrefetches.has(key)) return;
    const promise = apiGet(path, { params });
    promise.catch(() => {});
    const entry = { promise, expiresAt: Date.now() + PREFETCH_TTL_MS };
    bootPrefetches.set(key, entry);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (bootPrefetches.get(key) === entry) bootPrefetches.delete(key);
      }, PREFETCH_TTL_MS + 100);
    }
    return;
  }

  fetchShared(key, path, params).catch(() => {});
}

function consumePrefetch(key) {
  const entry = bootPrefetches.get(key);
  if (!entry) return null;
  bootPrefetches.delete(key);
  if (entry.expiresAt < Date.now()) return null;
  return entry.promise;
}

export function useApi(path, { params, skip = false } = {}) {
  const paramsKey = stableKey(params);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const key = path ? requestKey(path, params) : null;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(() => {
    if (skip || !key) return { data: null, error: null, loading: false };
    const cached = getCachedEntry(key, path);
    return {
      data: cached ? cached.data : null,
      error: null,
      loading: !cached,
    };
  });

  useEffect(() => {
    if (skip || !path || !key) {
      setState((prev) => (prev.loading ? { ...prev, loading: false } : prev));
      return undefined;
    }

    const forceRefresh = attempt > 0;
    const cached = forceRefresh ? null : getCachedEntry(key, path);
    if (cached && cached.fresh) {
      setState({ data: cached.data, error: null, loading: false });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();

    if (cached) {
      // Stale-while-revalidate: render cached snapshot immediately and update silently.
      setState({ data: cached.data, error: null, loading: false });
    } else {
      setState((prev) => ({ data: prev.data, error: null, loading: true }));
    }

    const cacheable = isCacheablePublicPath(path);
    const pending =
      attempt === 0 && !cacheable ? consumePrefetch(key) : null;
    const requestPromise = pending
      ? pending
      : cacheable
        ? fetchShared(key, path, paramsRef.current, { bypassCache: forceRefresh })
        : apiGet(path, { params: paramsRef.current, signal: controller.signal });

    requestPromise
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (cancelled || error.name === 'AbortError') return;
        // Keep stale cached data visible if background revalidation transiently fails.
        setState((prev) =>
          cached && prev.data !== null
            ? { data: prev.data, error: null, loading: false }
            : { data: null, error, loading: false },
        );
      });

    return () => {
      cancelled = true;
      if (!cacheable) controller.abort();
    };
  }, [key, path, paramsKey, skip, attempt]);

  const refetch = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, refetch };
}
