/**
 * Search page — `/search/<query>`.
 *
 * The header search box already navigates here; this page turns that URL into a
 * `/devices` query (`q`, `sort`, `page`), so results come from the same rows the
 * admin console edits. An empty query lists the whole active catalog rather
 * than an empty screen.
 */

import React, { useEffect, useState } from 'react';

import LazyVideo from './LazyVideo';
import DataState, { EmptyState } from './DataState';
import Pager from './Pager';
import PhoneCard from './PhoneCard';
import SiteNav from './SiteNav';
import HomeFooter from './home/HomeFooter';
import { searchHref } from '../lib/api';
import { useDocumentHead } from '../lib/head';
import { navigate } from '../lib/router';
import { useApi } from '../lib/useApi';
import { useSiteSettings } from '../lib/useSiteSettings';

const PAGE_SIZE = 12;

const SORTS = [
  ['relevance', 'Relevance'],
  ['newest', 'Newest'],
  ['price_asc', 'Price ↑'],
  ['price_desc', 'Price ↓'],
  ['score_desc', 'Top rated'],
];

export default function SearchPage({ initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery);
  const [draft, setDraft] = useState(initialQuery);
  const [sort, setSort] = useState('relevance');
  const [page, setPage] = useState(1);
  const { settings } = useSiteSettings();

  /* The URL is the source of truth: back/forward and an in-page submit both
   * land here through this effect, so there is one code path for "run a new
   * search". */
  useEffect(() => {
    setQuery(initialQuery);
    setDraft(initialQuery);
    setPage(1);
  }, [initialQuery]);

  const { data, error, loading, refetch } = useApi('/devices', {
    params: {
      q: query || undefined,
      sort,
      page,
      page_size: PAGE_SIZE,
    },
  });

  const items = data?.items || [];
  const meta = data?.meta;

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
    <div className="search-page">
      <SiteNav action={{ label: 'Contact', href: '/', ariaLabel: 'Go to contact section on homepage' }} />

      {/* ── Exact Cinematic Hero Section matching Home Page with Relative Search Title ── */}
      <section className="section hero-section search-hero-exact" id="hero" style={{ minHeight: '65vh' }}>
        <div className="hero-bg">
          <LazyVideo className="section-video" src={settings.media?.search} priority />
        </div>
        <div className="section-overlay hero-gradient" />

        <div className="hero-content" style={{ maxWidth: '840px', width: '100%' }}>
          <p className="hero-subtitle">
            LIVE SEARCH{typeof meta?.total === 'number' ? ` · ${meta.total} ${query ? 'MATCHES' : 'SMARTPHONES'}` : ''}
          </p>
          <h1 className="hero-title hero-title--live">
            {query ? `SEARCH: ${query}` : 'FIND YOUR DEVICE'}
          </h1>
          <p className="hero-description">
            Precision benchmark scoring, honest price snapshots, and verified recommendations.
          </p>

          <form className="search-form" onSubmit={handleSubmit} role="search" style={{ margin: '22px auto 0', maxWidth: '640px' }}>
            <input
              type="search"
              className="search-input"
              placeholder="Search a phone, e.g. Pixel 8a, Snapdragon, 5G..."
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

        <div className="scroll-indicator">
          <span>Scroll</span>
          <div className="scroll-line" />
        </div>
      </section>

      <div className="search-wrap" style={{ paddingTop: '32px' }}>
        <h1 className="sr-only">{query ? `Search results for ${query}` : 'Search the catalog'}</h1>

        <div className="search-meta">
          <span>
            {meta
              ? `${meta.total} ${meta.total === 1 ? 'result' : 'results'}${query ? ` for "${query}"` : ' in the catalog'}`
              : 'Searching the live catalog…'}
          </span>
          <span className="category-toolbar-group">
            {SORTS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`category-toggle ${sort === value ? 'is-active' : ''}`}
                onClick={() => {
                  setSort(value);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </span>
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
              <div className="phone-grid">
                {items.map((device) => (
                  <PhoneCard key={device.id} device={{ ...device, brand_name: device.brand?.name }} />
                ))}
              </div>

              <Pager meta={meta} page={page} onChange={setPage} label="Search pages" />
            </>
          ) : (
            <EmptyState
              title={query ? `No phone matches "${query}".` : 'The catalog is empty.'}
              hint={
                query
                  ? 'Try a shorter term, or browse a category from the home page.'
                  : 'Publish devices in the admin console and they appear here immediately.'
              }
            />
          )}
        </DataState>
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}
