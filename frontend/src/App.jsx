import React, { Suspense, useEffect, lazy } from 'react';

import ErrorBoundary from './components/ErrorBoundary';
import Home from './components/Home';
import SiteNav from './components/SiteNav';
import HomeFooter from './components/home/HomeFooter';
import ComparisonDrawer from './components/compare/ComparisonDrawer';
import RmduLoader from './components/common/RmduLoader';
import { CompareProvider, useCompare } from './lib/useCompare';
import { useDocumentHead } from './lib/head';
import {
  registerRoutePrefetcher,
  useRoute,
  useScrollToTopOnRouteChange,
} from './lib/router';
import { prefetchApi } from './lib/useApi';

/**
 * Route-level code splitting: only the Home storefront is bundled up front.
 * Secondary pages, overlays, and the `/admin` console download on demand (and
 * storefront routes prefetch their chunk + API payload on link hover/focus,
 * matching Next.js `<Link prefetch>` feel in a Vite SPA).
 */
const loadCategoryPage = () => import('./components/CategoryPage');
const loadDevicePage = () => import('./components/DevicePage');
const loadSearchPage = () => import('./components/SearchPage');
const loadAccountPage = () => import('./components/AccountPage');
const loadComparePage = () => import('./components/ComparePage');
const loadCardPage = () => import('./components/CardPage');

const AdminApp = lazy(() => import('./admin/AdminApp'));
const AdvisorLauncher = lazy(() => import('./components/advisor/AdvisorLauncher'));
const ComparisonModal = lazy(() => import('./components/compare/ComparisonModal'));
const CategoryPage = lazy(loadCategoryPage);
const DevicePage = lazy(loadDevicePage);
const SearchPage = lazy(loadSearchPage);
const AccountPage = lazy(loadAccountPage);
const ComparePage = lazy(loadComparePage);
const CardPage = lazy(loadCardPage);

registerRoutePrefetcher((target) => {
  if (!target) return;
  if (target.kind === 'category' && target.slug) {
    loadCategoryPage();
    prefetchApi(`/site/categories/${encodeURIComponent(target.slug)}`);
  } else if (target.kind === 'device' && target.identifier) {
    loadDevicePage();
    prefetchApi(`/devices/${encodeURIComponent(target.identifier)}`);
  } else if (target.kind === 'search') {
    loadSearchPage();
  } else if (target.kind === 'account') {
    loadAccountPage();
  } else if (target.kind === 'compare') {
    loadComparePage();
    if (target.devices?.length >= 2) {
      prefetchApi('/compare', {
        params: {
          devices: target.devices.join(','),
          priority: target.priority || 'all-rounder',
        },
      });
    } else if (target.sessionId) {
      prefetchApi(`/compare/${encodeURIComponent(target.sessionId)}`);
    }
  } else if (target.kind === 'card') {
    loadCardPage();
  }
});

/** Mount the heavy comparison modal chunk only after the user first opens it, then keep mounted so close animations finish. */
function CompareOverlays() {
  const { isCompareModalOpen } = useCompare();
  const [hasOpenedModal, setHasOpenedModal] = React.useState(false);

  React.useEffect(() => {
    if (isCompareModalOpen && !hasOpenedModal) {
      setHasOpenedModal(true);
    }
  }, [isCompareModalOpen, hasOpenedModal]);

  return (
    <>
      <ComparisonDrawer />
      {hasOpenedModal ? (
        <Suspense fallback={null}>
          <ComparisonModal />
        </Suspense>
      ) : null}
    </>
  );
}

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
          <ComparePage
            sessionId={route.sessionId}
            deviceIds={route.devices}
            initialPriority={route.priority}
            initialBaseline={route.baseline}
          />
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
      return (
        <Suspense fallback={<PageSplash />}>
          <SearchPage initialQuery={route.query} initialSort={route.sort} />
        </Suspense>
      );
    }
    if (route.kind === 'device') {
      return (
        <Suspense fallback={<PageSplash />}>
          <DevicePage identifier={route.identifier} />
        </Suspense>
      );
    }
    if (route.kind === 'category') {
      return (
        <Suspense fallback={<PageSplash />}>
          <CategoryPage slug={route.slug} />
        </Suspense>
      );
    }
    if (route.kind === 'not_found') {
      return <NotFound />;
    }
    return <Home />;
  };

  const routeKey = `${route.kind}:${
    route.slug ||
    route.identifier ||
    route.query ||
    (route.devices?.length ? route.devices.join(',') : route.sessionId) ||
    route.code ||
    ''
  }`;

  return (
    <CompareProvider>
      <ErrorBoundary resetKey={routeKey}>
        <div key={routeKey} className={route.kind === 'home' ? undefined : 'route-stage-enter'}>
          {renderPublicView()}
        </div>
      </ErrorBoundary>
      {/* Overlays fail silently on their own; they must never take the page down. */}
      <ErrorBoundary silent resetKey={routeKey}>
        <CompareOverlays />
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
  return <RmduLoader variant="splash" size="lg" label="Opening studio console…" />;
}

/** Shown while an account/compare/card chunk downloads. */
function PageSplash() {
  return <RmduLoader variant="splash" size="lg" label="Preparing view…" />;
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
