/**
 * Admin console shell.
 *
 * Mounted only when the address is `/admin...`; App.jsx adds exactly one branch
 * and the storefront renders as before. The console is a thin client over the
 * FastAPI admin surface: every number it shows comes from the API, and every
 * error it renders is the server's own error code and message.
 *
 * Sign-in prefers the per-operator token issued by `POST /admin/session`, because
 * that is what puts a real name on every audit row. The shared `ADMIN_API_KEY`
 * stays reachable behind an "advanced" switch for recovery.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import {
  API_DOCS_URL,
  api,
  clearAdminCredential,
  getAdminToken,
  getOperatorName,
  hasAdminCredential,
  setAdminKey,
  signIn,
  verifySession,
} from './api';
import { Button, Notice, TextInput, cx } from './ui';
import { useRoute, navigate } from '../lib/router';
import { useDocumentHead } from '../lib/head';

import OverviewSection from './sections/Overview';
import ProductsSection from './sections/Products';
import DeviceEditor from './sections/DeviceEditor';
import CategoriesSection from './sections/Categories';
import SiteContentSection from './sections/SiteContent';
import BrandsSection from './sections/Brands';
import ReviewsSection from './sections/Reviews';
import RulesSection from './sections/Rules';
import AuditSection from './sections/Audit';
import ImportSection from './sections/Import';

import './admin.css';

const NAV = [
  { id: 'overview', label: 'Overview', hint: 'Catalog health' },
  { id: 'products', label: 'Products', hint: 'Create, edit, publish' },
  { id: 'import', label: 'Import', hint: 'Bulk add from CSV' },
  { id: 'categories', label: 'Categories', hint: 'Ordering and ranks' },
  { id: 'content', label: 'Site content', hint: 'Hero, nav, footer copy' },
  { id: 'brands', label: 'Brands', hint: 'Manufacturers' },
  { id: 'reviews', label: 'Reviews', hint: 'Moderation queue' },
  { id: 'rules', label: 'Scoring rules', hint: 'Recommendation weights' },
  { id: 'audit', label: 'Audit log', hint: 'Every admin write' },
];

export default function AdminApp() {
  const route = useRoute();

  // The console is one route under a single-document shell, so it has to replace
  // the storefront's title or a tab full of admin reads "RMDU Mobiles".
  useDocumentHead({
    title: `Admin console — ${route.section || 'overview'}`,
    description: 'Operator console for the RMDU Mobiles catalog.',
    path: `/admin${route.section ? `/${route.section}` : ''}`,
    noindex: true,
  });

  const [signedIn, setSignedIn] = useState(hasAdminCredential);
  const [gateError, setGateError] = useState(null);
  const [checking, setChecking] = useState(hasAdminCredential);
  const [session, setSession] = useState(null);
  const [toast, setToast] = useState(null);
  const [statsTick, setStatsTick] = useState(0);

  // Section links are relative to `/admin`; the router owns the browser state.
  const go = useCallback((path) => navigate(`/admin${path ? `/${path}` : ''}`), []);

  const notify = useCallback((tone, message) => {
    setToast({ tone, message, at: Date.now() });
  }, []);

  // Sections ask for this after a write, so the sidebar counters stay honest
  // instead of showing the numbers from the moment the console was unlocked.
  const refreshStats = useCallback(() => setStatsTick((value) => value + 1), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  /* A stored credential is only trusted after the server agrees with it. A token
   * is checked against `/admin/session`, which reads no table; the shared key has
   * no metadata route, so it is verified against the first real read instead. */
  useEffect(() => {
    if (!signedIn) {
      setChecking(false);
      setSession(null);
      return undefined;
    }
    let alive = true;
    setChecking(true);
    const probe = getAdminToken() ? verifySession() : api('/admin/stats', { admin: true });

    probe
      .then(async (data) => {
        if (!alive) return;
        const stats = data?.counts ? data : await api('/admin/stats', { admin: true });
        if (!alive) return;
        setSession(stats);
        setGateError(null);
      })
      .catch((error) => {
        if (!alive) return;
        // The server rejected the credential: drop it so the gate renders
        // instead of every section failing one after another.
        clearAdminCredential();
        setSession(null);
        setSignedIn(false);
        setGateError(error);
      })
      .finally(() => alive && setChecking(false));

    return () => {
      alive = false;
    };
  }, [signedIn]);

  // `refreshStats` bumps this counter after a write. The fetch is deliberately
  // silent: a failed refresh must not replace the screen the operator is editing.
  useEffect(() => {
    if (statsTick === 0 || !hasAdminCredential()) return undefined;
    let alive = true;
    api('/admin/stats', { admin: true })
      .then((data) => {
        if (alive) setSession(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [statsTick]);

  const unlock = async ({ operator, secret, sharedKey }) => {
    setChecking(true);
    setGateError(null);
    try {
      if (sharedKey) setAdminKey(sharedKey);
      else await signIn({ operator, secret });
      const data = await api('/admin/stats', { admin: true });
      setSession(data);
      setSignedIn(true);
    } catch (error) {
      clearAdminCredential();
      setSession(null);
      setSignedIn(false);
      setGateError(error);
    } finally {
      setChecking(false);
    }
  };

  const lock = () => {
    clearAdminCredential();
    setSession(null);
    setSignedIn(false);
    notify('info', 'Signed out of the console.');
  };

  const counts = session?.counts || {};

  const section = NAV.some((item) => item.id === route.section) ? route.section : 'overview';

  const header = useMemo(() => {
    const current = NAV.find((item) => item.id === section);
    return current || NAV[0];
  }, [section]);

  if (!signedIn) {
    return <LoginGate error={gateError} busy={checking} onSubmit={unlock} />;
  }

  if (checking && !session) {
    return (
      <div className="adm-shell adm-shell--center">
        <span className="adm-spin" />
        <p>Checking your admin session…</p>
      </div>
    );
  }

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <span className="adm-brand__mark">RMDU</span>
          <span className="adm-brand__sub">Admin console</span>
        </div>

        <nav className="adm-nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('adm-nav__item', section === item.id && 'is-active')}
              onClick={() => go(item.id)}
            >
              <span className="adm-nav__label">{item.label}</span>
              <span className="adm-nav__hint">{item.hint}</span>
            </button>
          ))}
        </nav>

        <div className="adm-sidebar__foot">
          <div className="adm-mini">
            <span>{counts.devices ?? '–'} devices</span>
            <span>{counts.categories ?? '–'} categories</span>
            <span>{counts.brands ?? '–'} brands</span>
          </div>
          <p className="adm-mini">
            <span>{actorLabel()}</span>
          </p>
          <Button variant="ghost" size="sm" onClick={lock}>
            Sign out
          </Button>
          <button type="button" className="adm-link" onClick={() => navigate('/')}>
            ← Back to storefront
          </button>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-topbar">
          <div>
            <span className="adm-eyebrow">{header.hint}</span>
            <h1>{header.label}</h1>
          </div>
          <div className="adm-topbar__meta">
            <span className="adm-dot" />
            <a
              href={API_DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="adm-link"
              title="Open interactive FastAPI documentation"
            >
              API Docs ↗
            </a>
          </div>
        </header>

        {toast ? (
          <Notice tone={toast.tone} onClose={() => setToast(null)}>
            {toast.message}
          </Notice>
        ) : null}

        {section === 'overview' ? <OverviewSection navigate={go} notify={notify} /> : null}

        {section === 'products' && !route.param ? (
          <ProductsSection navigate={go} notify={notify} refreshStats={refreshStats} />
        ) : null}

        {section === 'products' && route.param ? (
          <DeviceEditor
            deviceId={route.param}
            navigate={go}
            notify={notify}
            refreshStats={refreshStats}
          />
        ) : null}

        {section === 'import' ? (
          <ImportSection notify={notify} refreshStats={refreshStats} navigate={go} />
        ) : null}

        {section === 'categories' ? (
          <CategoriesSection navigate={go} notify={notify} refreshStats={refreshStats} />
        ) : null}
        {section === 'content' ? <SiteContentSection notify={notify} /> : null}
        {section === 'brands' ? <BrandsSection notify={notify} refreshStats={refreshStats} /> : null}
        {section === 'reviews' ? <ReviewsSection notify={notify} /> : null}
        {section === 'rules' ? <RulesSection notify={notify} /> : null}
        {section === 'audit' ? <AuditSection /> : null}
      </main>
    </div>
  );
}

/** Who the audit trail will name for this session. */
function actorLabel() {
  const operator = getOperatorName();
  return operator ? `Signed in as ${operator}` : 'Signed in with the shared key';
}

function LoginGate({ error, busy, onSubmit }) {
  const [mode, setMode] = useState('operator');
  const [operator, setOperator] = useState('');
  const [secret, setSecret] = useState('');
  const [sharedKey, setSharedKey] = useState('');

  const ready = mode === 'operator' ? operator.trim() && secret : sharedKey.trim();

  return (
    <div className="adm-shell adm-shell--center">
      <form
        className="adm-gate"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          onSubmit(
            mode === 'operator'
              ? { operator: operator.trim(), secret }
              : { sharedKey: sharedKey.trim() },
          );
        }}
      >
        <div className="adm-brand">
          <span className="adm-brand__mark">RMDU</span>
          <span className="adm-brand__sub">Admin console</span>
        </div>

        {mode === 'operator' ? (
          <>
            <p className="adm-gate__intro">
              Sign in with your operator name and secret. The console keeps only the short-lived
              token it receives, in this tab&apos;s sessionStorage, and every write is recorded
              against your name.
            </p>
            <TextInput
              value={operator}
              onChange={setOperator}
              autoFocus
              autoComplete="username"
              placeholder="Operator name"
            />
            <TextInput
              value={secret}
              onChange={setSecret}
              type="password"
              autoComplete="current-password"
              placeholder="Operator secret"
            />
          </>
        ) : (
          <>
            <p className="adm-gate__intro">
              Paste the server&apos;s <code>ADMIN_API_KEY</code>. Requests carry the
              <code>X-Admin-Key</code> header, and the audit trail records them as{' '}
              <code>shared-key</code> — use this only to recover when no operator is configured.
            </p>
            <TextInput
              value={sharedKey}
              onChange={setSharedKey}
              type="password"
              autoFocus
              autoComplete="off"
              placeholder="ADMIN_API_KEY"
            />
          </>
        )}

        <Button type="submit" busy={busy} disabled={!ready}>
          {mode === 'operator' ? 'Sign in' : 'Unlock'}
        </Button>

        <button
          type="button"
          className="adm-link"
          onClick={() => setMode(mode === 'operator' ? 'shared' : 'operator')}
        >
          {mode === 'operator'
            ? 'Use the shared admin key instead'
            : 'Sign in as an operator instead'}
        </button>

        {error ? (
          <Notice tone="danger" title={error.code || 'Could not sign in'}>
            {error.message}
          </Notice>
        ) : null}
      </form>
    </div>
  );
}
