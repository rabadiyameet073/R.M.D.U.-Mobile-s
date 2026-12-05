/**
 * Admin API client.
 *
 * The storefront talks to its public API; the console talks only to the FastAPI
 * admin surface. Two credentials are accepted there:
 *
 *   - `X-Admin-Token` — a short-lived token signed for one operator, obtained by
 *     exchanging that operator's secret at `POST /admin/session`. Audit rows are
 *     attributed to the operator's name.
 *   - `X-Admin-Key`   — the shared `ADMIN_API_KEY`, kept as break-glass access and
 *     audited as `shared-key` because it identifies nobody in particular.
 *
 * Both live in sessionStorage only. Every write on this surface is audited
 * server-side, so nothing here may invent a success: an error returned by the
 * API is shown verbatim, including the `migration_required` 503 that names an
 * unapplied SQL file.
 */

const DEFAULT_BASE = 'http://127.0.0.1:8000/api/v1';
const TOKEN_STORAGE = 'rmdu.admin.token';
const OPERATOR_STORAGE = 'rmdu.admin.operator';
const KEY_STORAGE = 'rmdu.admin.key';

if (import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL) {
  console.error('[RMDU Admin API] VITE_API_BASE_URL was not set at build time; admin API calls will fail.');
}

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');

function readStore(name) {
  try {
    return sessionStorage.getItem(name) || '';
  } catch {
    return '';
  }
}

function writeStore(name, value) {
  try {
    if (value) sessionStorage.setItem(name, value);
    else sessionStorage.removeItem(name);
  } catch {
    /* private mode: keep the credential in memory only */
  }
}

/* ── Per-operator token ── */

export function getAdminToken() {
  return readStore(TOKEN_STORAGE);
}

export function getOperatorName() {
  return readStore(OPERATOR_STORAGE);
}

export function setAdminSession(session) {
  writeStore(TOKEN_STORAGE, session?.token || '');
  writeStore(OPERATOR_STORAGE, session?.operator || '');
}

export function clearAdminSession() {
  writeStore(TOKEN_STORAGE, '');
  writeStore(OPERATOR_STORAGE, '');
}

/* ── Break-glass shared secret ── */

export function getAdminKey() {
  return readStore(KEY_STORAGE);
}

export function setAdminKey(value) {
  writeStore(KEY_STORAGE, value);
}

export function clearAdminKey() {
  writeStore(KEY_STORAGE, '');
}

/* ── Either credential ── */

/** True when this browser holds something the server will accept. */
export function hasAdminCredential() {
  return Boolean(getAdminToken() || getAdminKey());
}

export function clearAdminCredential() {
  clearAdminSession();
  clearAdminKey();
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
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

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function describeError(status, code, data) {
  if (code === 'migration_required') {
    return 'A database migration this endpoint needs has not been applied yet.';
  }
  if (code === 'version_conflict') {
    return 'Someone else saved this row first. Reload and apply your change again.';
  }
  if (code === 'admin_disabled') {
    return 'The admin surface is disabled: set ADMIN_API_KEY or the operator list on the server.';
  }
  if (code === 'invalid_credentials') {
    return 'Unknown operator or wrong secret.';
  }
  if (code === 'invalid_admin_token') {
    return 'Your admin session expired. Sign in again.';
  }
  if (status === 0) return 'The API is unreachable. Is the backend running?';
  return '';
}

export async function api(path, options = {}) {
  const { method = 'GET', body, admin = false, params } = options;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (admin) {
    // The token is preferred: it names the operator in the audit trail. The
    // shared key stays usable so an operator can still get in if the signing
    // secret is misconfigured.
    const token = getAdminToken();
    const key = getAdminKey();
    if (token) headers['X-Admin-Token'] = token;
    else if (key) headers['X-Admin-Key'] = key;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(params)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError(describeError(0, 'network_error'), {
      status: 0,
      code: 'network_error',
      details: { cause: String(error) },
    });
  }

  if (response.status === 204) return null;

  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (response.ok) return data;

  const envelope = data?.error || {};
  const validation = Array.isArray(data?.detail)
    ? data.detail.map((item) => `${(item.loc || []).slice(1).join('.') || 'body'}: ${item.msg}`).join('; ')
    : null;
  const code = envelope.code || (validation ? 'validation_error' : 'http_error');

  // An expired token is a credential problem, not a permissions one: drop it so
  // the gate renders instead of every screen failing one after another.
  if (response.status === 401) clearAdminCredential();

  const message =
    envelope.message || validation || describeError(response.status, code, data) || `HTTP ${response.status}`;
  throw new ApiError(message, { status: response.status, code, details: data });
}

/**
 * Upload one file to Supabase Storage and return its public URL.
 *
 * The backend checks the kind, type and size and returns a one-time signed URL;
 * the file then goes straight to Storage (it never passes through the API).
 * `kind`: device-image | brand-logo | site-image | site-video.
 */
export async function uploadMedia(file, kind) {
  const ticket = await api('/admin/media/upload-url', {
    method: 'POST',
    admin: true,
    body: {
      kind,
      filename: file.name,
      content_type: file.type || 'application/octet-stream',
      size_bytes: file.size,
    },
  });
  let response;
  try {
    response = await fetch(ticket.upload_url, {
      method: ticket.method || 'PUT',
      headers: ticket.headers || {},
      body: file,
    });
  } catch (error) {
    throw new ApiError('The upload could not reach Storage.', {
      code: 'upload_network_error',
      details: { cause: String(error) },
    });
  }
  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(`Storage refused the file (HTTP ${response.status}).`, {
      status: response.status,
      code: 'upload_failed',
      details: safeJson(text),
    });
  }
  return ticket.public_url;
}

/** GET an admin-only file (CSV template) and hand it to the browser as a download. */
export async function downloadAdminFile(path, filename) {
  const headers = {};
  const token = getAdminToken();
  const key = getAdminKey();
  if (token) headers['X-Admin-Token'] = token;
  else if (key) headers['X-Admin-Key'] = key;
  const response = await fetch(`${API_BASE}${path}`, { headers });
  if (!response.ok) {
    throw new ApiError(`Download failed (HTTP ${response.status}).`, { status: response.status, code: 'http_error' });
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Where the backend serves its interactive docs (same host as the API). */
export const API_DOCS_URL = `${API_BASE.replace(/\/api\/v\d+$/, '')}/docs`;

/**
 * Exchange an operator secret for a short-lived token.
 *
 * The token, not the secret, is what every later request carries, so the secret
 * is typed once per session and never stored.
 */
export async function signIn({ operator, secret }) {
  const session = await api('/admin/session', { method: 'POST', body: { operator, secret } });
  setAdminSession(session);
  return session;
}

/**
 * Confirm a stored token is still valid without extending it.
 *
 * Returns `null` when there is nothing to check, and throws (after clearing the
 * token) when the server rejects it.
 */
export async function verifySession() {
  if (!getAdminToken()) return null;
  return api('/admin/session', { admin: true });
}

let schemasPromise = null;

/**
 * Load the live OpenAPI component schemas once; forms are generated from them.
 *
 * The document is served under the versioned prefix the client already knows,
 * so forms always describe the exact API they call.
 */
export function loadSchemas() {
  if (!schemasPromise) {
    schemasPromise = fetch(`${API_BASE}/openapi.json`, { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : null))
      .then((doc) => doc?.components?.schemas || {})
      .catch(() => ({}));
  }
  return schemasPromise;
}
