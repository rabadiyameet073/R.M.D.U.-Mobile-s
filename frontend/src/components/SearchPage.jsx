/**
 * Search page — `/search/<query>`.
 *
 * The header search box already navigates here; this page turns that URL into a
 * `/devices` query (`q`, `sort`, `page`), so results come from the same rows the
 * admin console edits. An empty query lists the whole active catalog rather
 * than an empty screen.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';

import SearchFilterDrawer, {
  countActiveFilters,
  DEFAULT_SEARCH_FILTERS,
  filtersToApiParams,
  summarizeActiveFilters,
} from './common/SearchFilterDrawer';
import StorefrontCurtainShell from './common/StorefrontCurtainShell';
import LazyVideo from './LazyVideo';
import DataState, { EmptyState } from './DataState';
import Pager from './Pager';
import PhoneCard from './PhoneCard';
import { searchHref } from '../lib/api';
import { useDocumentHead } from '../lib/head';
import { navigate } from '../lib/router';
import { useApi } from '../lib/useApi';
import { useLuxuryGridMotion } from '../lib/useLuxuryGridMotion';
import { budgetTiers, useSiteSettings } from '../lib/useSiteSettings';

const PAGE_SIZE = 12;

/** Holds the line's height until the text arrives, so the form does not jump. */
const KEEP_LINE = '\u00a0';

export default function SearchPage({ initialQuery = '', initialSort = 'relevance' }) {
  const [query, setQuery] = useState(initialQuery);
  const [draft, setDraft] = useState(initialQuery);
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_SEARCH_FILTERS,
    sort: initialSort || DEFAULT_SEARCH_FILTERS.sort,
  }));
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const { settings } = useSiteSettings();
  const searchCopy = settings.search || {};

  const tierOptions = useMemo(
    () => budgetTiers(settings, { withAll: true, allLabel: 'All Prices' }),
    [settings],
  );

  const { data: apiBrands, loading: brandsLoading } = useApi('/brands');
  const { data: apiCategories, loading: categoriesLoading } = useApi('/categories');
  const { data: facets, loading: facetsLoading } = useApi('/devices/facets');

  const brands = Array.isArray(apiBrands) ? apiBrands : [];
  const categories = Array.isArray(apiCategories) ? apiCategories : [];

  /* The URL is the source of truth: back/forward and an in-page submit both
   * land here through this effect, so there is one code path for "run a new
   * search". */
  useEffect(() => {
    setQuery(initialQuery);
    setDraft(initialQuery);
    setFilters((prev) => ({
      ...prev,
      sort: initialSort || DEFAULT_SEARCH_FILTERS.sort,
    }));
    setPage(1);
  }, [initialQuery, initialSort]);

  const filterParams = useMemo(
    () => filtersToApiParams(filters, tierOptions),
    [filters, tierOptions],
  );

  const { data, error, loading, refetch } = useApi('/devices', {
    params: {
      q: query || undefined,
      ...filterParams,
      page,
      page_size: PAGE_SIZE,
    },
  });

  const activeCount = useMemo(() => countActiveFilters(filters), [filters]);
  const summaryParts = useMemo(
    () => summarizeActiveFilters(filters, { brands, categories, facets, tierOptions }),
    [filters, brands, categories, facets, tierOptions],
  );

  const hasFilters = activeCount > 0;
  const resetFilters = () => {
    setFilters(DEFAULT_SEARCH_FILTERS);
    setPage(1);
  };

  const handleApplyFilters = useCallback((nextFilters) => {
    setFilters(nextFilters);
    setPage(1);
  }, []);

  const handleCloseFilters = useCallback(() => {
    setIsFilterOpen(false);
  }, []);

  const gridRef = useRef(null);
  const items = data?.items || [];
  const meta = data?.meta;
  const gridSignature = useMemo(
    () => (items.length ? `${page}:${items.map((d) => d.id || d.slug).join('|')}` : ''),
    [items, page],
  );

  useLuxuryGridMotion(gridRef, gridSignature);

  /* Result pages are generated from user input: a crawler that follows them can
   * index an unbounded number of near-duplicate documents, so they stay out of
   * the index but remain followable. */
  useDocumentHead({
    title: query ? `Search: ${query}` : 'Search the catalog',
    description: query
      ? `Phones matching "${query}" in the RMDU Mobiles catalog, ranked by how they actually perform.`
      : 'Search every phone in the RMDU Mobiles catalog by name, brand or model.',
    path: searchHref(query),
    noindex: true,
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    navigate(searchHref(draft.trim()));
  };

  return (
    <StorefrontCurtainShell
      className="search-page"
      navAction={{ label: 'Contact', href: '/', ariaLabel: 'Go to contact section on homepage' }}
      motionKey={`search:${query}`}
      overlay={
        <SearchFilterDrawer
          isOpen={isFilterOpen}
          onClose={handleCloseFilters}
          applied={filters}
          onApply={handleApplyFilters}
          brands={brands}
          brandsLoading={brandsLoading}
          categories={categories}
          categoriesLoading={categoriesLoading}
          facets={facets}
          facetsLoading={facetsLoading}
          tierOptions={tierOptions}
        />
      }
    >
      {/* ── Exact Cinematic Hero Section matching Home Page with Relative Search Title ── */}
      <section className="section hero-section search-hero-exact" id="hero" style={{ minHeight: '65vh' }}>
        <div className="hero-bg">
          <LazyVideo className="section-video" src={settings.media?.search} priority continuous />
        </div>
        <div className="section-overlay hero-gradient" />

        <div className="hero-content" style={{ maxWidth: '840px', width: '100%' }}>
          <h1 className="hero-title hero-title--live">
            {query || searchCopy.title || KEEP_LINE}
          </h1>
          <p className="hero-description">
            {searchCopy.subtitle || KEEP_LINE}
          </p>

          <form className="search-form" onSubmit={handleSubmit} role="search" style={{ margin: '22px auto 0', maxWidth: '640px' }}>
            <input
              type="search"
              className="search-input"
              placeholder={searchCopy.placeholder}
              value={draft}
              maxLength={80}
              onChange={(event) => setDraft(event.target.value)}
              aria-label="Search devices"
            />
            <button type="submit" className="search-submit">
              Search
            </button>
          </form>
        </div>

        <div className="scroll-indicator" aria-hidden="true">
          <span>Scroll</span>
          <div className="scroll-line" />
        </div>
      </section>

      <div className="search-wrap" style={{ paddingTop: '32px' }}>
        <h1 className="sr-only">{query ? `Search results for ${query}` : 'Search the catalog'}</h1>

        <div className="search-meta">
          <div className="search-meta-head">
            <div className="search-meta-summary">
              <span>
                {query
                  ? `Curated matches for "${query}"`
                  : 'Independent Smartphone Catalog'}
              </span>
              {summaryParts.length ? (
                <p className="search-meta-active-line">{summaryParts.join(' · ')}</p>
              ) : null}
            </div>

            <button
              type="button"
              className={`search-filter-trigger${activeCount > 0 ? ' has-filters' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={isFilterOpen}
              onClick={() => setIsFilterOpen(true)}
            >
              <SlidersHorizontal size={15} color="currentColor" aria-hidden="true" />
              <span>Filters &amp; Sort</span>
              {activeCount > 0 ? (
                <span className="search-filter-badge" aria-label={`${activeCount} active filters`}>
                  {activeCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <DataState
          loading={loading}
          error={error}
          onRetry={refetch}
          errorLabel="Search could not run."
          rows={4}
          label="Searching…"
        >
          {items.length ? (
            <>
              <div ref={gridRef} className="phone-grid">
                {items.map((device) => (
                  <PhoneCard key={device.id} device={{ ...device, brand_name: device.brand?.name }} />
                ))}
              </div>

              <Pager meta={meta} page={page} onChange={setPage} label="Search pages" />
            </>
          ) : (
            <EmptyState
              title={
                hasFilters
                  ? 'No phones match these filters.'
                  : query
                    ? `No phone matches "${query}".`
                    : 'The catalog is empty.'
              }
              hint={
                hasFilters
                  ? 'Clear or adjust your selected filters inside Filters & Sort to see more devices.'
                  : query
                    ? 'Try a shorter term, or browse a category from the home page.'
                    : 'Publish devices in the admin console and they appear here immediately.'
              }
              action={
                hasFilters ? (
                  <button type="button" className="lux-btn-retail" onClick={resetFilters}>
                    Reset Filters
                  </button>
                ) : null
              }
            />
          )}
        </DataState>
      </div>
    </StorefrontCurtainShell>
  );
}
