import React, { Suspense, useEffect, lazy } from 'react';

import CategoryPage from './components/CategoryPage';
import DevicePage from './components/DevicePage';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './components/Home';
import SearchPage from './components/SearchPage';
import SiteNav from './components/SiteNav';
import HomeFooter from './components/home/HomeFooter';
import ComparisonDrawer from './components/compare/ComparisonDrawer';
import ComparisonModal from './components/compare/ComparisonModal';
import { CompareProvider } from './lib/useCompare';
import { useDocumentHead } from './lib/head';
import { useRoute, useScrollToTopOnRouteChange } from './lib/router';

/**
 * The console is only reachable by typing `/admin` and is never linked from the
 * storefront, so shipping it in the same chunk made every visitor download code
 * they cannot use. Loading it on demand keeps the storefront bundle small.
 */
const AdminApp = lazy(() => import('./admin/AdminApp'));
const AdvisorLauncher = lazy(() => import('./components/advisor/AdvisorLauncher'));
const AccountPage = lazy(() => import('./components/AccountPage'));
const ComparePage = lazy(() => import('./components/ComparePage'));
const CardPage = lazy(() => import('./components/CardPage'));

/**
 * Route dispatch.
 *
 * There is no route table for content: anything that is not `/admin`, `/device`
 * or `/search` is treated as a category slug and resolved against the database.
 * That is what lets a category created in the console — or inserted in SQL —
 * have a working page immediately, with no code change.
 */
function App() {
  const route = useRoute();
  useScrollToTopOnRouteChange(route);

  useEffect(() => {
    document.body.setAttribute('data-page', route.pageKey || 'home');
    return () => {
      document.body.removeAttribute('data-page');
    };
  }, [route.pageKey]);

  if (route.kind === 'admin') {
    return (
      <ErrorBoundary resetKey={`${route.section}:${route.param || ''}`}>
        <Suspense fallback={<ConsoleSplash />}>
          <AdminApp />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const renderPublicView = () => {
    if (route.kind === 'account') {
      return (
        <Suspense fallback={<PageSplash />}>
          <AccountPage />
        </Suspense>
      );
    }
    if (route.kind === 'compare') {
      return (
        <Suspense fallback={<PageSplash />}>
          <ComparePage sessionId={route.sessionId} />
        </Suspense>
      );
    }
    if (route.kind === 'card') {
      return (
        <Suspense fallback={<PageSplash />}>
          <CardPage code={route.code} />
        </Suspense>
      );
    }
    if (route.kind === 'search') {
      return <SearchPage initialQuery={route.query} />;
    }
    if (route.kind === 'device') {
      return <DevicePage identifier={route.identifier} />;
    }
    if (route.kind === 'category') {
      return <CategoryPage slug={route.slug} />;
    }
    if (route.kind === 'not_found') {
      return <NotFound />;
    }
    return <Home />;
  };

  const routeKey = `${route.kind}:${route.slug || route.identifier || route.query || route.sessionId || route.code || ''}`;

  return (
    <CompareProvider>
      <ErrorBoundary resetKey={routeKey}>{renderPublicView()}</ErrorBoundary>
      {/* Overlays fail silently on their own; they must never take the page down. */}
      <ErrorBoundary silent resetKey={routeKey}>
        <ComparisonDrawer />
        <ComparisonModal />
      </ErrorBoundary>
      <ErrorBoundary silent>
        <Suspense fallback={null}>
          <AdvisorLauncher />
        </Suspense>
      </ErrorBoundary>
    </CompareProvider>
  );
}

/** Shown while the console chunk downloads. */
function ConsoleSplash() {
  return (
    <div className="data-state" role="status" aria-live="polite">
      <p className="data-state-label">Loading the console…</p>
    </div>
  );
}

/** Shown while an account/compare/card chunk downloads. */
function PageSplash() {
  return (
    <div className="data-state" role="status" aria-live="polite">
      <p className="data-state-label">Loading…</p>
    </div>
  );
}

/**
 * A path that matches nothing.
 *
 * The shell previously fell through to the home page, so a mistyped URL looked
 * like a working page and search engines indexed it as a duplicate of `/`.
 */
function NotFound() {
  useDocumentHead({
    title: 'Page not found',
    description: 'That page does not exist on RMDU Mobiles.',
    noindex: true,
  });

  return (
    <div className="device-page">
      <SiteNav action={{ label: 'Search', href: '/search' }} />
      <div className="device-wrap">
        <div className="empty-state">
          <h1 className="empty-state-title">Page not found.</h1>
          <p className="empty-state-hint">
            The address you opened does not match a page on this site. It may have been moved, or the
            link is mistyped.
          </p>
          <a className="button" href="/">
            Back to the homepage
          </a>
        </div>
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}

export default App;
