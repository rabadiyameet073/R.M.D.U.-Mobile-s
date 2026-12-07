/**
 * DynamicPhoneSection — the smartphone catalogue, read live from the API.
 *
 * Every list on this surface comes from the database through the backend:
 * - Category tabs and their counts: `GET /categories`
 * - Brand filter: `GET /brands`
 * - A category with no other filter: `GET /site/categories/{slug}`, which is
 *   the order the admin set in the console (manual rank), not a client sort.
 * - Any filter (brand, budget tier, search, sort) or "All": `GET /devices`
 *   with the filter as query parameters, paged on the server.
 *
 * Nothing is filtered or paginated in the browser, so a phone saved in the
 * admin panel appears here on the next request, under every category it was
 * assigned to, however large the catalogue grows.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Search,
  X,
  LayoutGrid,
  List,
  Check,
  Plus,
  Star,
  Cpu,
  Smartphone,
  Camera,
  Battery,
} from 'lucide-react';

import DataState, { EmptyState } from '../DataState';
import PhoneCard from '../PhoneCard';
import Pager from '../Pager';
import CategoryIcon from '../common/CategoryIcon';
import { useApi } from '../../lib/useApi';
import { deviceHref, formatPrice } from '../../lib/api';
import { useCompare } from '../../lib/useCompare';
import { budgetTiers, useSiteSettings } from '../../lib/useSiteSettings';

/** Accent used when "All" is selected or a category row has no colour. */
const DEFAULT_ACCENT = '#f59e0b';

/** The "All" pseudo-tab; every real tab comes from `GET /categories`. */
const ALL_TAB = { id: 'all', name: 'All Categories', slug: 'all', color_hex: DEFAULT_ACCENT };


/** UI sort key → `GET /devices` sort key. */
const SORT_PARAM = {
  relevance: 'featured',
  score: 'score_desc',
  price_asc: 'price_asc',
  price_desc: 'price_desc',
};

const PAGE_SIZE = 12;
const SEARCH_DEBOUNCE_MS = 300;

/** The value of `value`, `delay` ms after it last changed. */
function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function DynamicPhoneSection({
  id = 'smartphones',
  eyebrow = '',
  title = '',
  subtitle = '',
  initialCategory = 'all',
  showHeader = false,
  onOpenQuiz,
  initialCategories = null,
  initialBrands = null,
  initialTotalDevices = null,
  waitForParent = false,
}) {
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [activeTier, setActiveTier] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [sortBy, setSortBy] = useState('relevance');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
      setActiveTier('all');
      setPage(1);
    }
  }, [initialCategory]);

  const debouncedSearch = useDebounced(searchQuery.trim(), SEARCH_DEBOUNCE_MS);

  /* Tabs, counts and brands are rows in the database, not constants.
   * When the parent (`Home`) already received them via `/site/home`, reuse them
   * instead of issuing duplicate requests on mount. */
  const skipCategories = waitForParent || Array.isArray(initialCategories);
  const skipBrands = waitForParent || Array.isArray(initialBrands);
  const skipTotal = waitForParent || typeof initialTotalDevices === 'number';
  const { data: fetchedCategories } = useApi('/categories', { skip: skipCategories });
  const { data: fetchedBrands } = useApi('/brands', { skip: skipBrands });
  const { data: fetchedTotal } = useApi('/devices', {
    params: { page_size: 1 },
    skip: skipTotal,
  });

  const categoryRows = Array.isArray(initialCategories) ? initialCategories : fetchedCategories;
  const brandRows = Array.isArray(initialBrands) ? initialBrands : fetchedBrands;
  const allDeviceCount =
    typeof initialTotalDevices === 'number'
      ? initialTotalDevices
      : fetchedTotal?.meta?.total;

  const categoryTabs = useMemo(() => [ALL_TAB, ...(categoryRows || [])], [categoryRows]);
  const brandNames = useMemo(
    () => (brandRows || []).map((brand) => brand.name).filter(Boolean),
    [brandRows]
  );
  const currentCategoryObj =
    categoryTabs.find((category) => category.slug === activeCategory) || ALL_TAB;
  const accentColor = currentCategoryObj.color_hex || DEFAULT_ACCENT;
  /* Price bands are the shared `budget_tiers` setting (same as quiz + advisor),
   * sent to the API as `min_price` / `max_price`. */
  const { settings } = useSiteSettings({ skip: waitForParent });
  const tierOptions = useMemo(() => budgetTiers(settings, { withAll: true }), [settings]);
  const tier = tierOptions.find((item) => item.id === activeTier) || tierOptions[0];

  /* A category with no other filter is shown in the admin's ranking order.
   * Anything else is a filtered query, answered by `/devices`. */
  const rankedMode =
    activeCategory !== 'all' &&
    activeTier === 'all' &&
    selectedBrand === 'all' &&
    !debouncedSearch &&
    sortBy === 'relevance';

  const ranked = useApi(rankedMode ? `/site/categories/${encodeURIComponent(activeCategory)}` : null, {
    params: { page, page_size: PAGE_SIZE },
  });
  const filtered = useApi(rankedMode ? null : '/devices', {
    params: {
      category: activeCategory !== 'all' ? activeCategory : undefined,
      brand: selectedBrand !== 'all' ? selectedBrand : undefined,
      q: debouncedSearch || undefined,
      min_price: tier.min,
      max_price: tier.max,
      sort: SORT_PARAM[sortBy] || 'featured',
      page,
      page_size: PAGE_SIZE,
    },
  });

  const { data, loading, error, refetch } = rankedMode ? ranked : filtered;
  const devices = useMemo(() => {
    if (!data) return [];
    if (rankedMode) {
      return (data.devices || [])
        .filter((row) => row.device)
        .map((row) => ({ ...row.device, rank: row.rank ?? row.manual_rank ?? null }));
    }
    return data.items || [];
  }, [data, rankedMode]);
  const meta = data?.meta || null;
  const totalMatches = meta?.total ?? devices.length;

  /* Search typing resets to page 1 once the debounced term actually changes. */
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const handleCategoryChange = (slug) => {
    setActiveCategory(slug);
    setActiveTier('all');
    setPage(1);
  };

  const handleTierChange = (tierId) => {
    setActiveTier(tierId);
    setPage(1);
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setActiveTier('all');
    setSearchQuery('');
    setSelectedBrand('all');
    setSortBy('relevance');
    setPage(1);
  };

  return (
    <section
      className="dynamic-catalogue-section"
      id={id}
      style={{ '--catalogue-accent': accentColor }}
    >
      {/* ── Ambient Background Sheen ── */}
      <div className="dynamic-catalogue-glow" aria-hidden="true" />

      <div className="dynamic-catalogue-container">
        {/* ── Optional Header (Disabled by default to avoid duplicate hero banners) ── */}
        {showHeader && title ? (
          <div className="dynamic-catalogue-head">
            {eyebrow ? (
              <p className="dynamic-catalogue-eyebrow hero-subtitle">
                <span className="live-dot" />
                {eyebrow}
              </p>
            ) : null}
            <h1 className="dynamic-catalogue-title hero-title hero-title--live">{title}</h1>
            {subtitle ? <p className="dynamic-catalogue-subtitle hero-description">{subtitle}</p> : null}
            {onOpenQuiz ? (
              <div className="hero-actions" style={{ marginTop: '22px', display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <a href="#problem" className="btn-cta magnetic-btn">
                  Discover More <span className="arrow">→</span>
                </a>
                <button
                  type="button"
                  onClick={onOpenQuiz}
                  className="btn-quiz-hero"
                  aria-label="Open AI Recommendation Quiz"
                >
                  <Sparkles size={13} className="inline-block mr-1.5" /> AI Recommendation Quiz
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* ── Category Switcher Tabs ── */}
        <div className="dynamic-category-nav" role="tablist" aria-label="Smartphone Categories">
          {categoryTabs.map((cat) => {
            const isActive = activeCategory === cat.slug;
            const count = cat.slug === 'all' ? allDeviceCount : cat.device_count;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`dynamic-category-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => handleCategoryChange(cat.slug)}
                style={isActive ? { borderColor: cat.color_hex || DEFAULT_ACCENT, color: '#ffffff' } : undefined}
              >
                <span className="dynamic-category-tab-icon" aria-hidden="true">
                  <CategoryIcon slug={cat.slug} name={cat.name} icon={cat.icon} size={15} />
                </span>
                <span className="dynamic-category-tab-name">{cat.name}</span>
                {typeof count === 'number' ? (
                  <span className="dynamic-category-tab-badge">{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* ── Budget Tier Carousel / Filter Bar ── */}
        <div className="dynamic-tier-wrapper">
          <div className="dynamic-tier-scroller" role="group" aria-label="Filter by Budget Range">
            {tierOptions.map((item) => {
              const isActive = activeTier === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`dynamic-tier-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleTierChange(item.id)}
                >
                  <span className="dynamic-tier-label">{item.label}</span>
                  {/* Only the active band's count is known without one query per band. */}
                  {isActive && meta ? <span className="dynamic-tier-count">{totalMatches}</span> : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Interactive Toolbar: Search, Brand, Sort, View Toggle ── */}
        <div className="dynamic-catalogue-toolbar">
          <div className="dynamic-search-box">
            <span className="dynamic-search-icon" aria-hidden="true">
              <Search size={14} />
            </span>
            <input
              type="text"
              className="dynamic-search-input"
              placeholder="Search by phone or model name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search smartphones"
            />
            {searchQuery ? (
              <button
                type="button"
                className="dynamic-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          <div className="dynamic-toolbar-filters">
            {/* Brand Dropdown */}
            <div className="dynamic-select-wrap">
              <label htmlFor="brand-filter" className="sr-only">
                Filter by Brand
              </label>
              <select
                id="brand-filter"
                className="dynamic-select"
                value={selectedBrand}
                onChange={(e) => {
                  setSelectedBrand(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Brands ({brandNames.length})</option>
                {brandNames.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="dynamic-select-wrap">
              <label htmlFor="sort-filter" className="sr-only">
                Sort options
              </label>
              <select
                id="sort-filter"
                className="dynamic-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
              >
                <option value="relevance">Editor Ranking / Pick</option>
                <option value="score">Highest Benchmark Score</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="dynamic-view-toggle" role="group" aria-label="View layout">
              <button
                type="button"
                className={`dynamic-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                onClick={() => setViewMode('grid')}
                title="Grid Cards"
                aria-label="Grid layout"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                className={`dynamic-view-btn ${viewMode === 'table' ? 'is-active' : ''}`}
                onClick={() => setViewMode('table')}
                title="Specs Table"
                aria-label="Table layout"
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* ── Active Filters Summary Bar ── */}
        {(activeCategory !== 'all' || activeTier !== 'all' || selectedBrand !== 'all' || searchQuery) && (
          <div className="dynamic-filter-summary">
            <span className="dynamic-filter-summary-text">
              Showing <strong>{totalMatches}</strong> matching phones
            </span>
            <button type="button" className="dynamic-filter-reset-btn" onClick={handleResetFilters}>
              Reset all filters <X size={12} className="inline-block ml-1" />
            </button>
          </div>
        )}

        {/* ── Devices Surface ── */}
        <DataState
          loading={loading && !devices.length}
          error={error}
          onRetry={refetch}
          errorLabel="Could not load smartphone catalogue."
          label="Connecting to live database…"
          empty={!loading && !error && devices.length === 0}
          emptyTitle="No smartphones found"
          emptyHint="Try selecting 'All Categories' or loosening your search and price filters."
        >
          {devices.length > 0 ? (
            viewMode === 'grid' ? (
              <div className="dynamic-phones-grid">
                {devices.map((device) => (
                  <LuxuryPhoneCard
                    key={device.id || device.slug}
                    device={device}
                    rank={rankedMode ? device.rank : null}
                    accentColor={accentColor}
                  />
                ))}
              </div>
            ) : (
              <div className="dynamic-phones-table-wrap">
                <table className="dynamic-phones-table">
                  <thead>
                    <tr>
                      <th>Phone</th>
                      <th>Brand</th>
                      <th>Processor</th>
                      <th>Display</th>
                      <th>Battery</th>
                      <th>Camera</th>
                      <th>Score</th>
                      <th>Price</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {devices.map((dev) => (
                      <tr key={dev.id}>
                        <td>
                          <div className="tbl-device-cell">
                            {dev.image_url ? (
                              <img src={dev.image_url} alt="" className="tbl-thumb" loading="lazy" />
                            ) : null}
                            <div>
                              <a href={deviceHref(dev)} className="tbl-device-name">
                                {dev.name}
                              </a>
                              {dev.is_featured ? <span className="tbl-badge">Top Pick</span> : null}
                            </div>
                          </div>
                        </td>
                        <td>{dev.brand?.name || '—'}</td>
                        <td>{dev.key_specs?.processor_name || dev.specs?.processor_name || '—'}</td>
                        <td>
                          {dev.key_specs?.display_size_inch || dev.key_specs?.refresh_rate_hz
                            ? [
                                dev.key_specs?.display_size_inch ? `${dev.key_specs.display_size_inch}"` : null,
                                dev.key_specs?.refresh_rate_hz ? `${dev.key_specs.refresh_rate_hz}Hz` : null,
                              ]
                                .filter(Boolean)
                                .join(' ')
                            : '—'}
                        </td>
                        <td>
                          {dev.key_specs?.battery_mah ? `${dev.key_specs.battery_mah}mAh` : '—'}{' '}
                          {dev.key_specs?.charging_watt ? `(${dev.key_specs.charging_watt}W)` : ''}
                        </td>
                        <td>{dev.key_specs?.camera_primary_mp ? `${dev.key_specs.camera_primary_mp}MP` : '—'}</td>
                        <td>
                          <span className="tbl-score">
                            {dev.overall_score ? dev.overall_score.toFixed(1) : '—'}
                          </span>
                        </td>
                        <td>
                          <span className="tbl-price">{formatPrice(dev.price, dev.currency)}</span>
                        </td>
                        <td>
                          <a href={deviceHref(dev)} className="tbl-action-link">
                            Specs →
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <EmptyState
              title="No phones match these filters."
              hint="Try clearing the search term or switching to a broader budget tier."
            />
          )}

          {/* ── Pagination ── */}
          {meta && meta.total_pages > 1 ? (
            <div className="dynamic-catalogue-pager">
              <Pager meta={meta} page={page} onChange={setPage} label="Smartphone pages" />
            </div>
          ) : null}
        </DataState>
      </div>
    </section>
  );
}

/**
 * LuxuryPhoneCard: High-craft, tactile phone card adhering to Don Norman's 3 levels
 * of emotional design and creative-3d-animated-uiux standards.
 */
function LuxuryPhoneCard({ device, rank, accentColor }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { isPinned, togglePin } = useCompare();

  if (!device) return null;

  const showImage = Boolean(device.image_url) && !imageFailed;
  const pinned = isPinned(device.id) || isPinned(device.slug);
  const extra = device.extra || {};
  const specs = device.key_specs || device.specs || {};

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    togglePin(device);
  };

  const initials = (device.name || '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <article className="lux-card" style={accentColor ? { '--card-accent': accentColor } : undefined}>
      {/* ── Media & Holographic Badges ── */}
      <div className="lux-card-media">
        <a href={deviceHref(device)} className="lux-card-media-link" aria-label={`View ${device.name}`}>
          {showImage ? (
            <img
              src={device.image_url}
              alt={device.name}
              className="lux-card-img"
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span className="lux-card-fallback">{initials}</span>
          )}
        </a>

        {/* Rank Tag */}
        {rank ? <span className="lux-card-rank">#{rank}</span> : null}

        {/* Featured Tag */}
        {device.is_featured ? <span className="lux-card-featured">Editor Pick</span> : null}

        {/* Compare Pin Button */}
        <button
          type="button"
          onClick={handleCompareClick}
          className={`lux-card-pin ${pinned ? 'is-pinned' : ''}`}
          aria-label={pinned ? `Remove ${device.name} from comparison` : `Pin ${device.name} to comparison`}
          title={pinned ? 'Pinned to compare drawer' : 'Add to compare'}
        >
          {pinned ? (
            <>
              <Check size={11} className="inline-block mr-1" /> Pinned
            </>
          ) : (
            <>
              <Plus size={11} className="inline-block mr-1" /> Compare
            </>
          )}
        </button>
      </div>

      {/* ── Content ── */}
      <div className="lux-card-body">
        <div className="lux-card-header">
          <span className="lux-card-brand">{device.brand?.name || 'RMDU Verified'}</span>
          {device.overall_score ? (
            <span className="lux-card-score" title="RMDU Benchmark Composite Score">
              <Star size={11} className="inline-block fill-amber-400 text-amber-400 mr-1" />
              {device.overall_score.toFixed(1)}
            </span>
          ) : null}
        </div>

        <h3 className="lux-card-title">
          <a href={deviceHref(device)} className="lux-card-title-link">
            {device.name}
          </a>
        </h3>

        {/* Spec Chips */}
        <ul className="lux-card-specs" aria-label="Key Specifications">
          {specs.processor_name ? (
            <li className="lux-chip" title="Processor">
              <Cpu size={12} className="inline-block mr-1 text-amber-400/90" />
              {specs.processor_name}
            </li>
          ) : null}
          {specs.display_size_inch ? (
            <li className="lux-chip" title="Display">
              <Smartphone size={12} className="inline-block mr-1 text-cyan-400/90" />
              {specs.display_size_inch}&quot; {specs.refresh_rate_hz ? `${specs.refresh_rate_hz}Hz` : ''}
            </li>
          ) : null}
          {specs.camera_primary_mp ? (
            <li className="lux-chip" title="Primary Camera">
              <Camera size={12} className="inline-block mr-1 text-pink-400/90" />
              {specs.camera_primary_mp}MP
            </li>
          ) : null}
          {specs.battery_mah ? (
            <li className="lux-chip" title="Battery & Charging">
              <Battery size={12} className="inline-block mr-1 text-emerald-400/90" />
              {specs.battery_mah}mAh {specs.charging_watt ? `· ${specs.charging_watt}W` : ''}
            </li>
          ) : null}
          {specs.five_g ? (
            <li className="lux-chip lux-chip--highlight" title="5G Connectivity">
              5G
            </li>
          ) : null}
        </ul>

        {/* Bottom Bar: Price & Action */}
        <div className="lux-card-foot">
          <div className="lux-card-pricing">
            <span className="lux-price-label">Snapshot Price</span>
            <span className="lux-price-val">{formatPrice(device.price, device.currency)}</span>
          </div>

          <div className="lux-card-actions">
            {extra.amazon_search_url ? (
              <a
                href={extra.amazon_search_url}
                target="_blank"
                rel="noopener noreferrer"
                className="lux-btn-retail"
                title="Search on Amazon India"
              >
                Amazon
              </a>
            ) : null}
            {extra.flipkart_search_url ? (
              <a
                href={extra.flipkart_search_url}
                target="_blank"
                rel="noopener noreferrer"
                className="lux-btn-retail"
                title="Search on Flipkart"
              >
                Flipkart
              </a>
            ) : null}
            <a href={deviceHref(device)} className="lux-btn-view" title="Detailed specifications & benchmark tests">
              View →
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
