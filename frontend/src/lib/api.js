/**
 * Public API client.
 *
 * The storefront renders only what the API returns. There is no offline
 * catalogue: when the API fails, the page shows the failure (with a retry)
 * instead of stand-in data, so a visitor never sees a phone, price or category
 * that is not in the database. Failures arrive in the API's standard envelope
 * (`{ error: { code, message, details } }`) and are rethrown as `ApiError` so a
 * page can render the server's own words instead of guessing.
 */

import { getAccessToken } from './supabaseClient';

const DEFAULT_BASE = import.meta.env.PROD ? '/api/v1' : 'http://127.0.0.1:8000/api/v1';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildQuery(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.append(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

const PUBLIC_READ_RE =
  /^\/(site(\/|$)|categories(\/|$)|brands(\/|$)|devices(\/|$)|meta$|recommendations\/(rules|quick)|compare$)/;

/**
 * Catalog reads that are the same for every visitor. They may be stored in the
 * browser, and they are sent without the visitor's login: a request that carries
 * one is never answered from the CDN, and the answer would be identical.
 */
export function isPublicRead(path) {
  return typeof path === 'string' && PUBLIC_READ_RE.test(path);
}

async function authHeaders(extra = {}) {
  const headers = { ...extra };
  if (!headers.Authorization) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseResponse(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  const data = text ? safeJson(text) : null;

  if (!response.ok) {
    const envelope = data?.error || {};
    const retryAfter = response.headers.get('Retry-After');
    const details = envelope.details ?? (retryAfter ? { retry_after: Number(retryAfter) } : data);
    throw new ApiError(
      envelope.message || `Request failed (HTTP ${response.status}).`,
      { status: response.status, code: envelope.code || 'http_error', details },
    );
  }
  return data;
}

const DEFAULT_TIMEOUT_MS = 12000;
let mutationInvalidator = null;

/** Let `useApi.js` clear cached GET entries when a catalog/review write succeeds. */
export function registerMutationInvalidator(fn) {
  mutationInvalidator = fn;
}

function shouldInvalidateOnMutation(method, path) {
  if (method === 'GET' || method === 'HEAD') return false;
  if (!path) return false;
  if (path.startsWith('/ai/') || path.startsWith('/recommendations') || path.startsWith('/compare')) {
    return false;
  }
  return true;
}

async function request(
  method,
  path,
  { params, body, signal, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS, cache, onResponse } = {},
) {
  const url = `${API_BASE}${path}${buildQuery(params)}`;
  const baseHeaders = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };
  const reqHeaders =
    method === 'GET' && isPublicRead(path) ? baseHeaders : await authHeaders(baseHeaders);

  // Never let a hung upstream stall the page indefinitely (preserves caller aborts).
  const controller = new AbortController();
  let timedOut = false;
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onCallerAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method,
      signal: controller.signal,
      headers: reqHeaders,
      cache,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError' && !timedOut) throw error;
    throw new ApiError(
      timedOut ? 'The catalog service took too long to respond.' : 'The catalog service is unreachable.',
      {
        status: 0,
        code: timedOut ? 'timeout' : 'network_error',
        details: { cause: String(error) },
      },
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onCallerAbort);
  }

  const parsed = await parseResponse(response);
  onResponse?.(response);
  if (shouldInvalidateOnMutation(method, path) && typeof mutationInvalidator === 'function') {
    mutationInvalidator(path);
  }
  return parsed;
}

export async function apiGet(path, { params, signal, headers, cache, onResponse } = {}) {
  return request('GET', path, { params, signal, headers, cache, onResponse });
}

export async function apiPost(path, body = {}, { signal, headers } = {}) {
  return request('POST', path, { body, signal, headers });
}

export async function apiPatch(path, body = {}, { signal, headers } = {}) {
  return request('PATCH', path, { body, signal, headers });
}

export async function apiDelete(path, { params, signal, headers } = {}) {
  return request('DELETE', path, { params, signal, headers });
}

/** `/device/<slug>` when the row has a slug, otherwise the uuid. */
export function deviceHref(device) {
  if (!device) return '/';
  return `/device/${encodeURIComponent(device.slug || device.id)}`;
}

/** `/<category-slug>` — a new category row gets a working page with no code change. */
export function categoryHref(category) {
  if (!category?.slug) return '/';
  return `/${encodeURIComponent(category.slug)}`;
}

/** `/search/<query>` — one segment so the query is crawlable and shareable. */
export function searchHref(query) {
  const trimmed = (query || '').trim();
  return trimmed ? `/search/${encodeURIComponent(trimmed)}` : '/search';
}

export function compareHref(target, { priority = 'all-rounder', baseline = '' } = {}) {
  if (target && typeof target === 'object' && !Array.isArray(target)) {
    return compareHref(target.devices || target.items || target.sessionId, {
      priority: target.priority || priority,
      baseline: target.baseline || baseline,
    });
  }
  if (Array.isArray(target)) {
    const slugs = target
      .map((item) => (typeof item === 'string' ? item : item?.slug || item?.id))
      .filter(Boolean);
    if (slugs.length < 2) return '/compare';
    const parts = [
      `devices=${slugs.map((s) => encodeURIComponent(s)).join(',')}`,
      `priority=${encodeURIComponent(priority || 'all-rounder')}`,
    ];
    if (baseline) parts.push(`base=${encodeURIComponent(baseline)}`);
    return `/compare?${parts.join('&')}`;
  }
  if (typeof target === 'string' && target) {
    return `/compare/${encodeURIComponent(target)}`;
  }
  return '/compare';
}

/** Reliable clipboard copy with offscreen textarea fallback for Brave/strict browsers. */
export async function copyTextReliably(text) {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fall through to execCommand fallback below */
    }
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return Boolean(document.execCommand?.('copy'));
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export function cardHref(code) {
  if (!code) return '/';
  return `/card/${encodeURIComponent(code)}`;
}

const currencyFormatters = new Map();

export function formatPrice(amount, currency = 'INR') {
  if (amount === null || amount === undefined) return 'Price on request';
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return 'Price on request';
  const key = currency || 'INR';
  if (!currencyFormatters.has(key)) {
    try {
      currencyFormatters.set(
        key,
        new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: key,
          maximumFractionDigits: 0,
        }),
      );
    } catch {
      currencyFormatters.set(key, null);
    }
  }
  const formatter = currencyFormatters.get(key);
  return formatter ? formatter.format(numeric) : `${key} ${Math.round(numeric)}`;
}
