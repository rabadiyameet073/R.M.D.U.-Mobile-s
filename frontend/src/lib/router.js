/**
 * History router.
 *
 * The storefront used to be addressable only as `#/device/<slug>`. Every route
 * therefore collapsed into one URL for crawlers and analytics, `robots.txt`
 * could not distinguish a category from a device page, and a shared link always
 * opened at the home page's scroll position after a full reload of the shell.
 *
 * This module keeps the same route shapes — home, `/search/<query>`,
 * `/device/<slug-or-uuid>`, `/<category-slug>`, `/admin/<section>` — but reads
 * them from `window.location.pathname` and navigates with `history.pushState`.
 * Old `#/...` links are rewritten in place once, on boot, so nothing that was
 * shared before stops working.
 *
 * There is still no route *table* for content: an unknown single segment is a
 * category slug and is resolved against the database, which is what lets a row
 * created in the console have a working page with no deploy.
 */

import { useEffect, useState } from 'react';

const NAVIGATE_EVENT = 'rmdu:navigate';

/** Paths that must never be handled by the client router. */
const NON_ROUTE_PREFIXES = ['/api/', '/assets/', '/media/', '/src/'];
const FILE_EXTENSION = /\.[a-z0-9]{2,5}$/i;

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Parse a pathname into the route object the pages consume. */
export function parseRoute(pathname = window.location.pathname) {
  const segments = (pathname || '/')
    .split('/')
    .filter(Boolean)
    .map(decodeSegment);

  const [first, ...rest] = segments;

  if (!first) return { kind: 'home', pageKey: 'home' };

  const lower = first.toLowerCase();

  if (lower === 'admin') {
    const rawSection = (rest[0] || 'overview').toLowerCase();
    const section = rawSection === 'product' ? 'products' : rawSection;
    return {
      kind: 'admin',
      pageKey: 'admin',
      section,
      param: rest.slice(1).join('/') || null,
    };
  }

  if (lower === 'account' && rest.length === 0) {
    return { kind: 'account', pageKey: 'account' };
  }

  if (lower === 'compare') {
    return { kind: 'compare', pageKey: 'compare', sessionId: rest[0] || '' };
  }

  if (lower === 'card') {
    return { kind: 'card', pageKey: 'card', code: rest[0] || '' };
  }

  if (lower === 'search') {
    return { kind: 'search', pageKey: 'search', query: rest.join('/') };
  }

  if (lower === 'device') {
    return { kind: 'device', pageKey: 'device', identifier: rest[0] || '' };
  }

  // A deeper path that is not one of the known prefixes is a real 404: treating
  // it as a category slug would show "nothing here yet" for a broken URL.
  if (rest.length) {
    return { kind: 'not_found', pageKey: 'not-found' };
  }

  return { kind: 'category', pageKey: first, slug: first };
}

/** Build a path for a route object (the inverse of `parseRoute`). */
export function routePath(route) {
  if (!route) return '/';
  switch (route.kind) {
    case 'admin':
      return `/admin${route.section && route.section !== 'overview' ? `/${route.section}` : ''}${
        route.param ? `/${route.param}` : ''
      }`;
    case 'account':
      return '/account';
    case 'compare':
      return route.sessionId ? `/compare/${encodeURIComponent(route.sessionId)}` : '/compare';
    case 'card':
      return route.code ? `/card/${encodeURIComponent(route.code)}` : '/card';
    case 'search':
      return route.query ? `/search/${encodeURIComponent(route.query)}` : '/search';
    case 'device':
      return `/device/${encodeURIComponent(route.identifier || '')}`;
    case 'category':
      return `/${encodeURIComponent(route.slug || '')}`;
    default:
      return '/';
  }
}

/** Push (or replace) a new address and let the app re-render. */
export function navigate(to, { replace = false } = {}) {
  const url = new URL(to, window.location.origin);
  const next = `${url.pathname}${url.search}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (next === current) return;

  if (replace) window.history.replaceState({}, '', next);
  else window.history.pushState({}, '', next);

  // Drop any legacy hash so a rewritten address never carries both.
  if (window.location.hash) window.history.replaceState({}, '', next);

  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

/**
 * Rewrite a `#/path` address to its pathname form before the first render.
 * Existing shared links keep working, and the browser bar stops carrying two
 * forms of the same route.
 */
export function redirectLegacyHash() {
  const hash = window.location.hash;
  if (!hash || !/^#!?\//.test(hash)) return;
  const path = hash.replace(/^#!?/, '');
  window.history.replaceState({}, '', path || '/');
}

function isPlainLeftClick(event) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  );
}

function isInternalHref(anchor) {
  if (anchor.target && anchor.target !== '_self') return false;
  if (anchor.hasAttribute('download') || anchor.dataset.native === 'true') return false;
  const href = anchor.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return false;
  }
  const url = new URL(anchor.href, window.location.origin);
  if (url.origin !== window.location.origin) return false;
  if (NON_ROUTE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return false;
  if (FILE_EXTENSION.test(url.pathname)) return false;
  return true;
}

let installed = false;
let routePrefetcher = null;
const prefetchedPaths = new Set();

/** Register a callback invoked when the user hovers/focuses an internal link. */
export function registerRoutePrefetcher(fn) {
  routePrefetcher = fn;
}

/**
 * Install the one-time browser wiring: legacy-hash rewrite, same-origin link
 * interception, hover/focus route prefetching, and scroll restoration.
 */
export function installRouter() {
  redirectLegacyHash();
  if (installed || typeof document === 'undefined') return;
  installed = true;

  document.addEventListener('click', (event) => {
    if (!isPlainLeftClick(event)) return;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    if (!anchor || !isInternalHref(anchor)) return;
    const url = new URL(anchor.href, window.location.origin);
    event.preventDefault();
    navigate(`${url.pathname}${url.search}`);
  });

  // React SPA equivalent of Next.js `<Link prefetch>`: warm the target route's
  // lazy JS chunk and API payload on pointer hover or keyboard focus.
  const onLinkIntent = (event) => {
    if (!routePrefetcher) return;
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    if (!anchor || !isInternalHref(anchor)) return;
    const url = new URL(anchor.href, window.location.origin);
    if (url.pathname === window.location.pathname || prefetchedPaths.has(url.pathname)) return;
    prefetchedPaths.add(url.pathname);
    try {
      routePrefetcher(parseRoute(url.pathname));
    } catch {
      // Prefetching is best-effort only.
    }
  };
  document.addEventListener('pointerenter', onLinkIntent, { capture: true, passive: true });
  document.addEventListener('focusin', onLinkIntent, { capture: true, passive: true });
}

/** Current route, re-rendered on pushState, back and forward. */
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute());

  useEffect(() => {
    const onChange = () => setRoute(parseRoute());
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAVIGATE_EVENT, onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(NAVIGATE_EVENT, onChange);
    };
  }, []);

  return route;
}

/** Scroll to the top whenever the route changes (a new page starts at the top). */
export function useScrollToTopOnRouteChange(route) {
  const key = routePath(route);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [key]);
}
