/**
 * Fetch-on-mount hook for the public API.
 *
 * Every storefront page reads through this hook, so "content lives in the
 * database" is true by construction: there is no local cache, no seed array and
 * no build-time snapshot to drift out of date. Navigating away aborts the
 * in-flight request, and `refetch()` is what an error panel's retry button
 * calls.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { apiGet } from './api';

function stableKey(params) {
  if (!params) return '';
  const keys = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort();
  if (!keys.length) return '';
  return JSON.stringify(keys.map((key) => [key, params[key]]));
}

/* Single-use boot/hover prefetch map.
 * Lets `main.jsx` and hover-prefetching start GET requests before React mounts,
 * without creating any persistent stale cache: each entry is deleted the moment
 * `useApi` consumes it (or after `PREFETCH_TTL_MS`), so later navigations and
 * retries always hit the live API. */
const bootPrefetches = new Map();
const PREFETCH_TTL_MS = 15000;

function requestKey(path, params) {
  return `${path}::${stableKey(params)}`;
}

export function prefetchApi(path, { params } = {}) {
  if (!path) return;
  const key = requestKey(path, params);
  if (bootPrefetches.has(key)) return;
  const promise = apiGet(path, { params });
  // Prevent unhandled rejection warnings if a route never consumes this prefetch.
  promise.catch(() => {});
  const entry = { promise, expiresAt: Date.now() + PREFETCH_TTL_MS };
  bootPrefetches.set(key, entry);
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      if (bootPrefetches.get(key) === entry) bootPrefetches.delete(key);
    }, PREFETCH_TTL_MS + 100);
  }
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

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ data: null, error: null, loading: !skip });

  useEffect(() => {
    if (skip || !path) {
      setState((prev) => (prev.loading ? { ...prev, loading: false } : prev));
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;

    setState((prev) => ({ data: prev.data, error: null, loading: true }));

    const pending =
      attempt === 0 ? consumePrefetch(requestKey(path, paramsRef.current)) : null;
    const requestPromise =
      pending || apiGet(path, { params: paramsRef.current, signal: controller.signal });

    requestPromise
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (cancelled || error.name === 'AbortError') return;
        setState({ data: null, error, loading: false });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [path, paramsKey, skip, attempt]);

  const refetch = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, refetch };
}
