/**
 * Stale-While-Revalidate (SWR) fetch hook for the public catalog API.
 *
 * Shows a page from the last known copy at once, then brings it up to date:
 * - Only public, unauthenticated reads are stored (`isPublicRead` in `api.js`).
 *   Private, admin, AI and retail card routes never touch browser storage.
 * - Copies live in memory (`<= 120` keys) and in `localStorage` (`<= 40` keys),
 *   so a new tab or a reload paints immediately. Nothing older than five minutes
 *   is shown, and anything older than 25 s is refreshed in the background.
 * - Vercel's CDN answers instantly even when its own copy has aged, and marks
 *   that answer `x-vercel-cache: STALE` while it refreshes. `followUp` asks again
 *   two seconds later and updates the open page only if something changed, which
 *   is what makes an admin edit appear without waiting on a cold server.
 * - Identical requests made at the same time share one HTTP call.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { apiGet, isPublicRead, registerMutationInvalidator } from './api';

const FRESH_TTL_MS = 25 * 1000; // aligned with the API's `max-age=30`
const MAX_STALE_MS = 5 * 60 * 1000;
const MAX_MEMORY_ENTRIES = 120;
const MAX_STORED_ENTRIES = 40;
const MAX_STORED_CHARS = 180 * 1024;
const STORE_PREFIX = 'rmdu_swr_v2:';
const FOLLOW_UP_DELAYS_MS = [2000, 5000];

const memory = new Map(); // key -> { data, cachedAt }
const inflight = new Map(); // key -> promise
const listeners = new Map(); // key -> Set<(data) => void>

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

/* ── Browser storage: "<time saved>|<json>" per key ─────────────────────── */

function storedKeys() {
  return Object.keys(window.localStorage).filter((name) => name.startsWith(STORE_PREFIX));
}

function savedAt(name) {
  return Number.parseInt(window.localStorage.getItem(name) || '0', 10) || 0;
}

function readStored(key) {
  try {
    const name = `${STORE_PREFIX}${key}`;
    const raw = window.localStorage.getItem(name);
    if (!raw) return null;
    const split = raw.indexOf('|');
    const cachedAt = Number(raw.slice(0, split));
    if (!(Date.now() - cachedAt <= MAX_STALE_MS)) {
      window.localStorage.removeItem(name);
      return null;
    }
    return { data: JSON.parse(raw.slice(split + 1)), cachedAt };
  } catch {
    return null; // Storage blocked or unreadable: the network answers instead.
  }
}

function writeStored(key, entry) {
  try {
    const json = JSON.stringify(entry.data);
    if (json.length > MAX_STORED_CHARS) return;
    const name = `${STORE_PREFIX}${key}`;
    const others = storedKeys().filter((item) => item !== name);
    if (others.length >= MAX_STORED_ENTRIES) {
      others
        .sort((a, b) => savedAt(a) - savedAt(b))
        .slice(0, others.length - MAX_STORED_ENTRIES + 1)
        .forEach((item) => window.localStorage.removeItem(item));
    }
    window.localStorage.setItem(name, `${entry.cachedAt}|${json}`);
  } catch {
    // Quota or private browsing: the in-memory copy still works.
  }
}

/* ── Cache ──────────────────────────────────────────────────────────────── */

function remember(key, entry) {
  memory.delete(key); // re-insert as the most recently used
  while (memory.size >= MAX_MEMORY_ENTRIES) memory.delete(memory.keys().next().value);
  memory.set(key, entry);
}

function getCached(key, path) {
  if (!isPublicRead(path)) return null;
  let entry = memory.get(key);
  if (entry && Date.now() - entry.cachedAt > MAX_STALE_MS) {
    memory.delete(key);
    entry = null;
  }
  entry = entry || readStored(key);
  if (!entry) return null;
  remember(key, entry);
  return { ...entry, fresh: Date.now() - entry.cachedAt <= FRESH_TTL_MS };
}

/** Store an answer; an unchanged one keeps its identity so nothing re-renders. */
function store(key, data) {
  const previous = memory.get(key)?.data;
  const same = previous !== undefined && JSON.stringify(previous) === JSON.stringify(data);
  const entry = { data: same ? previous : data, cachedAt: Date.now() };
  remember(key, entry);
  writeStored(key, entry);
  return { data: entry.data, changed: !same };
}

/** Forget every stored read (called after any successful catalog write). */
function invalidateApiCache() {
  memory.clear();
  try {
    storedKeys().forEach((name) => window.localStorage.removeItem(name));
  } catch {
    // Storage blocked: there was nothing to forget.
  }
}

registerMutationInvalidator(invalidateApiCache);

function followUp(key, path, params, round) {
  if (round >= FOLLOW_UP_DELAYS_MS.length) return;
  window.setTimeout(() => {
    fetchShared(key, path, params, { revalidate: true, round: round + 1 }).catch(() => {});
  }, FOLLOW_UP_DELAYS_MS[round]);
}

function fetchShared(key, path, params, { revalidate = false, round = 0 } = {}) {
  if (!revalidate && inflight.has(key)) return inflight.get(key);

  let agedCopy = false;
  const promise = apiGet(path, {
    params,
    // Skip the browser's own 30 s copy when the point is to get a newer one.
    cache: revalidate ? 'no-cache' : undefined,
    onResponse: (response) => {
      agedCopy = response.headers.get('x-vercel-cache') === 'STALE';
    },
  })
    .then((answer) => {
      const { data, changed } = store(key, answer);
      if (changed) listeners.get(key)?.forEach((notify) => notify(data));
      if (agedCopy) followUp(key, path, params, round);
      return data;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });

  if (!revalidate) inflight.set(key, promise);
  return promise;
}

/** Store an answer that arrived inside another one, so it is not asked for again. */
export function primeApi(path, data) {
  remember(requestKey(path), { data, cachedAt: Date.now() });
}

/** Start a public read early (boot, link hover) so the page finds it ready. */
export function prefetchApi(path, { params } = {}) {
  if (!isPublicRead(path)) return;
  const key = requestKey(path, params);
  if (getCached(key, path)?.fresh) return;
  fetchShared(key, path, params).catch(() => {});
}

export function useApi(path, { params, skip = false } = {}) {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const key = path ? requestKey(path, params) : null;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(() => {
    if (skip || !key) return { data: null, error: null, loading: false };
    const cached = getCached(key, path);
    return { data: cached ? cached.data : null, error: null, loading: !cached };
  });

  /* An update that arrives after the first answer (see `followUp`). */
  useEffect(() => {
    if (skip || !key || !isPublicRead(path)) return undefined;
    const notify = (data) => setState({ data, error: null, loading: false });
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(notify);
    return () => {
      const group = listeners.get(key);
      group?.delete(notify);
      if (group && !group.size) listeners.delete(key);
    };
  }, [key, path, skip]);

  useEffect(() => {
    if (skip || !path || !key) {
      setState((prev) => (prev.loading ? { ...prev, loading: false } : prev));
      return undefined;
    }

    const retry = attempt > 0;
    const cached = retry ? null : getCached(key, path);
    if (cached?.fresh) {
      setState({ data: cached.data, error: null, loading: false });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();

    if (cached) setState({ data: cached.data, error: null, loading: false });
    else setState((prev) => ({ data: prev.data, error: null, loading: true }));

    const shared = isPublicRead(path);
    const pending = shared
      ? fetchShared(key, path, paramsRef.current, { revalidate: retry })
      : apiGet(path, { params: paramsRef.current, signal: controller.signal });

    pending
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (cancelled || error.name === 'AbortError') return;
        // Keep the copy on screen when only the background refresh failed.
        setState((prev) =>
          cached && prev.data !== null
            ? { data: prev.data, error: null, loading: false }
            : { data: null, error, loading: false },
        );
      });

    return () => {
      cancelled = true;
      if (!shared) controller.abort();
    };
  }, [key, path, skip, attempt]);

  const refetch = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, refetch };
}
