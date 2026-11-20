/**
 * DynamicPhoneSection — Unified Dynamic Smartphone Catalogue & Recommendations.
 *
 * A single, high-performance React component that dynamically renders and re-renders
 * the entire smartphone recommendation index from the live database.
 *
 * Capabilities:
 * - Reactive Category Tabs (All, Budget Killer, Gaming Guru, Camera Champ, Battery Boss, GOAT)
 * - Dynamic Budget Tier Pills (Under ₹10K, ₹10K–₹20K, ₹20K–₹30K, ₹30K–₹40K, ₹40K–₹50K, Above ₹50K)
 * - Live Search, Brand Filtering, and Multi-criteria Sorting
 * - Pure React state reactivity: instant re-rendering with zero page reloads
 * - 100% synchronized with SQLite / Admin panel (Add/Remove/Edit reflects immediately)
 * - Luxury glassmorphic styling with category-reactive luminous sheen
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

const CATEGORIES = [
  { id: 'all', name: 'All Categories', slug: 'all', color: '#f59e0b' },
  { id: 'budget-killer', name: 'Budget Killer', slug: 'budget-killer', color: '#22c55e' },
  { id: 'gaming-guru', name: 'Gaming Guru', slug: 'gaming-guru', color: '#8b5cf6' },
  { id: 'camera-champ', name: 'Camera Champ', slug: 'camera-champ', color: '#ec4899' },
  { id: 'battery-boss', name: 'Battery Boss', slug: 'battery-boss', color: '#f59e0b' },
  { id: 'goat', name: 'G.O.A.T', slug: 'goat', color: '#ef4444' },
];

const BUDGET_TIERS = [
  { id: 'all', label: 'All Budgets', tagSlug: 'all', min: 0, max: Infinity },
  { id: 'sub-10k', label: 'Under ₹10,000', tag: 'Up to ₹10,000', tagSlug: 'under-10k', min: 0, max: 10000 },
  { id: '10k-20k', label: '₹10K – ₹20K', tag: '₹10,001–₹20,000', tagSlug: '10k-20k', min: 10001, max: 20000 },
  { id: '20k-30k', label: '₹20K – ₹30K', tag: '₹20,001–₹30,000', tagSlug: '20k-30k', min: 20001, max: 30000 },
  { id: '30k-40k', label: '₹30K – ₹40K', tag: '₹30,001–₹40,000', tagSlug: '30k-40k', min: 30001, max: 40000 },
  { id: '40k-50k', label: '₹40K – ₹50K', tag: '₹40,001–₹50,000', tagSlug: '40k-50k', min: 40001, max: 50000 },
  { id: 'above-50k', label: 'Above ₹50,000', tag: 'Above ₹50,000', tagSlug: 'above-50k', min: 50001, max: Infinity },
];

/** Robust matcher for category assignment across relational rows and metadata */
function matchesCategory(dev, catSlug) {
  if (!catSlug || catSlug === 'all') return true;
  const extra = dev.extra || {};
  const catSlugs = extra.category_slugs || [];
  if (catSlugs.includes(catSlug)) return true;
  const categoriesList = dev.categories || [];
  return categoriesList.some((c) => c.slug === catSlug || c.category_slug === catSlug);
}

/** Robust matcher for budget tiers across tag slug, label, and numeric price */
function matchesTier(dev, tier) {
  if (!tier || tier.id === 'all') return true;
  const extra = dev.extra || {};
  const explicitTier = extra.budget_tier;
  if (explicitTier && (explicitTier === tier.id || explicitTier === tier.tagSlug)) {
    return true;
  }
  const budgetTiers = extra.budget_tiers || [];
  if (tier.tag && budgetTiers.some((bt) => bt.includes(tier.tag) || tier.tag.includes(bt))) {
    return true;
  }
  const price = Number(dev.price) || 0;
  return price >= tier.min && price <= tier.max;
}

const PAGE_SIZE = 12;

export default function DynamicPhoneSection({
  id = 'smartphones',
  eyebrow = '',
  title = '',
  subtitle = '',
  initialCategory = 'all',
  showHeader = false,
  onOpenQuiz,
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

  // Fetch complete live devices catalogue from DB
  const { data, loading, error, refetch } = useApi('/devices', {
    params: { page_size: 100, sort: 'relevance' },
  });

  const rawDevices = data?.items || [];

  // Extract unique brands from live devices
  const availableBrands = useMemo(() => {
    const set = new Set();
    rawDevices.forEach((d) => {
      const bName = d.brand?.name || (typeof d.brand === 'string' ? d.brand : null);
      if (bName) set.add(bName);
    });
    return Array.from(set).sort();
  }, [rawDevices]);

  // Active category definition
  const currentCategoryObj = useMemo(
    () => CATEGORIES.find((c) => c.slug === activeCategory) || CATEGORIES[0],
    [activeCategory]
  );

  // Compute live tier counts within current category
  const tierCounts = useMemo(() => {
    const counts = { all: 0 };
    BUDGET_TIERS.forEach((t) => {
      counts[t.id] = 0;
    });

    rawDevices.forEach((dev) => {
      if (!matchesCategory(dev, activeCategory)) return;

      counts.all += 1;

      BUDGET_TIERS.forEach((tier) => {
        if (tier.id === 'all') return;
        if (matchesTier(dev, tier)) {
          counts[tier.id] += 1;
        }
      });
    });

    return counts;
  }, [rawDevices, activeCategory]);

  // Main reactive filter pipeline
  const filteredDevices = useMemo(() => {
    let list = [...rawDevices];

    // 1. Filter Category
    if (activeCategory !== 'all') {
      list = list.filter((dev) => matchesCategory(dev, activeCategory));
    }

    // 2. Filter Budget Tier
    if (activeTier !== 'all') {
      const tierObj = BUDGET_TIERS.find((t) => t.id === activeTier);
      if (tierObj) {
        list = list.filter((dev) => matchesTier(dev, tierObj));
      }
    }

    // 3. Filter Brand
    if (selectedBrand !== 'all') {
      list = list.filter((dev) => {
        const bName = dev.brand?.name || (typeof dev.brand === 'string' ? dev.brand : '');
        return bName.toLowerCase() === selectedBrand.toLowerCase();
      });
    }

    // 4. Filter Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((dev) => {
        const name = (dev.name || '').toLowerCase();
        const brand = (dev.brand?.name || '').toLowerCase();
        const proc = (dev.key_specs?.processor_name || dev.specs?.processor_name || '').toLowerCase();
        const slug = (dev.slug || '').toLowerCase();
        return name.includes(q) || brand.includes(q) || proc.includes(q) || slug.includes(q);
      });
    }

    // 5. Sorting
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    } else if (sortBy === 'score') {
      list.sort((a, b) => (Number(b.overall_score) || 0) - (Number(a.overall_score) || 0));
    } else {
      // Relevance / Rank: top featured or placement rank first
      list.sort((a, b) => {
        if (a.is_featured && !b.is_featured) return -1;
        if (!a.is_featured && b.is_featured) return 1;
        return (Number(b.overall_score) || 0) - (Number(a.overall_score) || 0);
      });
    }

    return list;
  }, [rawDevices, activeCategory, activeTier, selectedBrand, searchQuery, sortBy]);

  // Pagination slice
  const totalItems = filteredDevices.length;
  const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedDevices = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredDevices.slice(start, start + PAGE_SIZE);
  }, [filteredDevices, currentPage]);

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
      style={{ '--catalogue-accent': currentCategoryObj.color }}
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
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`dynamic-category-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => handleCategoryChange(cat.slug)}
                style={isActive ? { borderColor: cat.color, color: '#ffffff' } : undefined}
              >
                <span className="dynamic-category-tab-icon" aria-hidden="true">
                  <CategoryIcon slug={cat.slug} name={cat.name} size={15} />
                </span>
                <span className="dynamic-category-tab-name">{cat.name}</span>
                {cat.slug !== 'all' ? (
                  <span className="dynamic-category-tab-badge">
                    {rawDevices.filter((d) => matchesCategory(d, cat.slug)).length}
                  </span>
                ) : (
                  <span className="dynamic-category-tab-badge">{rawDevices.length}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Budget Tier Carousel / Filter Bar ── */}
        <div className="dynamic-tier-wrapper">
          <div className="dynamic-tier-scroller" role="group" aria-label="Filter by Budget Range">
            {BUDGET_TIERS.map((tier) => {
              const isActive = activeTier === tier.id;
              const count = tierCounts[tier.id] ?? 0;
              return (
                <button
                  key={tier.id}
                  type="button"
                  className={`dynamic-tier-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleTierChange(tier.id)}
                >
                  <span className="dynamic-tier-label">{tier.label}</span>
                  <span className="dynamic-tier-count">{count}</span>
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
              placeholder="Search phone, chipset, 5G, 7000mAh..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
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
                <option value="all">All Brands ({availableBrands.length})</option>
                {availableBrands.map((b) => (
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
              Showing <strong>{filteredDevices.length}</strong> matching phones
            </span>
            <button type="button" className="dynamic-filter-reset-btn" onClick={handleResetFilters}>
              Reset all filters <X size={12} className="inline-block ml-1" />
            </button>
          </div>
        )}

        {/* ── Devices Surface ── */}
        <DataState
          loading={loading && !rawDevices.length}
          error={error}
          onRetry={refetch}
          errorLabel="Could not load smartphone catalogue."
          label="Connecting to live database…"
          empty={!loading && filteredDevices.length === 0}
          emptyTitle="No smartphones found"
          emptyHint="Try selecting 'All Categories' or loosening your search and price filters."
        >
          {filteredDevices.length > 0 ? (
            viewMode === 'grid' ? (
              <div className="dynamic-phones-grid">
                {paginatedDevices.map((device, index) => {
                  const rankNumber =
                    (device.extra?.placements || []).find((p) => p.category_id === `cat-${activeCategory}`)
                      ?.overall_rank ||
                    (activeCategory === 'all' ? (currentPage - 1) * PAGE_SIZE + index + 1 : null);

                  return (
                    <LuxuryPhoneCard
                      key={device.id || device.slug}
                      device={device}
                      rank={rankNumber}
                      accentColor={currentCategoryObj.color}
                    />
                  );
                })}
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
                    {paginatedDevices.map((dev) => (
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
                          {dev.key_specs?.display_size_inch ? `${dev.key_specs.display_size_inch}" ` : ''}
                          {dev.key_specs?.refresh_rate_hz ? `${dev.key_specs.refresh_rate_hz}Hz` : 'AMOLED'}
                        </td>
                        <td>
                          {dev.key_specs?.battery_mah ? `${dev.key_specs.battery_mah}mAh` : '5000mAh'}{' '}
                          {dev.key_specs?.charging_watt ? `(${dev.key_specs.charging_watt}W)` : ''}
                        </td>
                        <td>{dev.key_specs?.camera_primary_mp ? `${dev.key_specs.camera_primary_mp}MP` : '50MP'}</td>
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
          {totalPages > 1 ? (
            <div className="dynamic-catalogue-pager">
              <Pager
                meta={{ total: totalItems, page: currentPage, page_size: PAGE_SIZE, pages: totalPages }}
                page={currentPage}
                onChange={setPage}
                label="Smartphone pages"
              />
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
