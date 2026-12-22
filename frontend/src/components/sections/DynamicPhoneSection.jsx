/**
 * DynamicPhoneSection — Category collection & catalog showcase, read live from the API.
 *
 * When rendered on a dedicated CategoryPage (`initialCategory` is a category
 * slug), only that category's phones are displayed with ONE minimalist Price
 * Filter tucked at the top-right corner (no cross-category switcher tabs,
 * extra toolbar inputs, or device-count badges).
 *
 * Filtering and ranking remain 100% server-driven:
 * - Default ("All Brands" + "All Prices"): `GET /site/categories/{slug}` (admin's exact rank order)
 * - Brand and/or Price tier selected: `GET /devices?category={slug}&brand=...&min_price=...&max_price=...`
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';

import CatalogFilters from '../common/CatalogFilters';
import DataState from '../DataState';
import Pager from '../Pager';
import { useApi } from '../../lib/useApi';
import { deviceHref, formatPrice } from '../../lib/api';
import { useCompare } from '../../lib/useCompare';
import { useLuxuryGridMotion } from '../../lib/useLuxuryGridMotion';
import { budgetTiers, useSiteSettings } from '../../lib/useSiteSettings';

const PAGE_SIZE = 12;

const CATEGORY_SCORE_META = {
  'budget-killer': { shortLabel: 'Value', fullLabel: 'Value Score' },
  'gaming-guru': { shortLabel: 'Perf', fullLabel: 'Performance Score' },
  'camera-champ': { shortLabel: 'Camera', fullLabel: 'Camera Score' },
  'battery-boss': { shortLabel: 'Battery', fullLabel: 'Battery Score' },
  goat: { shortLabel: 'Overall', fullLabel: 'RMDU Overall Score' },
};

export default function DynamicPhoneSection({
  id = 'smartphones',
  eyebrow = '',
  title = '',
  subtitle = '',
  initialCategory = 'all',
  categoryName = '',
  showHeader = false,
}) {
  const lockedCategory = Boolean(initialCategory && initialCategory !== 'all');
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [activeTier, setActiveTier] = useState('all');
  const [activeBrand, setActiveBrand] = useState('all');
  const [rankingMode, setRankingMode] = useState('auto');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setActiveCategory(initialCategory || 'all');
    setActiveTier('all');
    setActiveBrand('all');
    setPage(1);
  }, [initialCategory]);

  const { settings } = useSiteSettings();
  const tierOptions = useMemo(
    () => budgetTiers(settings, { withAll: true, allLabel: 'All Prices' }),
    [settings],
  );
  const tier = tierOptions.find((item) => item.id === activeTier) || tierOptions[0];

  const { data: apiBrands, loading: brandsLoading } = useApi('/brands', {
    params: activeCategory !== 'all' ? { category: activeCategory } : undefined,
  });
  const brands = Array.isArray(apiBrands) ? apiBrands : [];

  /* Category pages (`lockedCategory` / activeCategory !== 'all') always query
   * `/site/categories/{slug}` even when Brand or Price filters are selected,
   * so score-based `auto` ranking and curated `manual` order always match the
   * category's metric (Performance, Camera, Battery, Value, or Overall). */
  const rankedMode = activeCategory !== 'all';

  const ranked = useApi(
    rankedMode ? `/site/categories/${encodeURIComponent(activeCategory)}` : null,
    {
      params: {
        ranking: rankingMode,
        brand: activeBrand !== 'all' ? activeBrand : undefined,
        min_price: tier?.min,
        max_price: tier?.max,
        page,
        page_size: PAGE_SIZE,
      },
    },
  );
  const filtered = useApi(rankedMode ? null : '/devices', {
    params: {
      brand: activeBrand !== 'all' ? activeBrand : undefined,
      min_price: tier?.min,
      max_price: tier?.max,
      sort: rankingMode === 'manual' ? 'featured' : 'score_desc',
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
        .map((row) => ({
          ...row.device,
          categoryScore: row.category_score,
          autoRank: row.auto_rank,
          manualRank: row.manual_rank,
          rank:
            row.rank ??
            (rankingMode === 'auto' ? row.auto_rank : row.manual_rank) ??
            null,
        }));
    }
    return data.items || [];
  }, [data, rankedMode, rankingMode]);

  const gridRef = useRef(null);
  const meta = data?.meta || null;
  const resolvedName = categoryName || data?.name || (lockedCategory ? initialCategory : 'Curated Collection');
  const hasFilters = activeTier !== 'all' || activeBrand !== 'all';
  const gridSignature = useMemo(
    () => (devices.length ? `${rankingMode}:${page}:${devices.map((d) => d.id || d.slug).join('|')}` : ''),
    [devices, page, rankingMode],
  );

  useLuxuryGridMotion(gridRef, gridSignature);

  const handleTierChange = (tierId) => {
    setActiveTier(tierId);
    setPage(1);
  };

  const handleBrandChange = (brandId) => {
    setActiveBrand(brandId);
    setPage(1);
  };

  const handleRankingModeChange = (nextMode) => {
    setRankingMode(nextMode === 'manual' ? 'manual' : 'auto');
    setPage(1);
  };

  const handleResetFilters = () => {
    setActiveBrand('all');
    setActiveTier('all');
    setPage(1);
  };

  return (
    <section className="dynamic-catalogue-section" id={id}>
      <div className="dynamic-catalogue-container">
        {showHeader && title ? (
          <div className="dynamic-catalogue-head">
            {eyebrow ? <p className="dynamic-catalogue-eyebrow">{eyebrow}</p> : null}
            <h2 className="dynamic-catalogue-title">{title}</h2>
            {subtitle ? <p className="dynamic-catalogue-subtitle">{subtitle}</p> : null}
          </div>
        ) : null}

        {/* ── Single Category Collection Header + Right-Corner Company & Price Filters ── */}
        <div className="collection-bar">
          <h2 className="collection-bar-title">{resolvedName}</h2>

          <CatalogFilters
            brands={brands}
            brandsLoading={brandsLoading}
            brandValue={activeBrand}
            onBrandChange={handleBrandChange}
            tierOptions={tierOptions}
            tierValue={activeTier}
            onTierChange={handleTierChange}
            showRankingToggle={lockedCategory}
            rankingMode={rankingMode}
            onRankingModeChange={handleRankingModeChange}
            idPrefix="collection"
          />
        </div>

        {/* ── Devices Gallery ── */}
        <DataState
          loading={loading && !devices.length}
          error={error}
          onRetry={refetch}
          errorLabel="Could not load smartphone collection."
          label="Loading curated models…"
          empty={!loading && !error && devices.length === 0}
          emptyTitle={hasFilters ? 'No models match these filters' : 'Nothing published here yet'}
          emptyHint={
            hasFilters
              ? 'Reset Company or Price filters to inspect the full ranked collection.'
              : 'Add smartphones in this category to populate the collection.'
          }
          emptyAction={
            hasFilters ? (
              <button type="button" className="lux-btn-retail" onClick={handleResetFilters}>
                Reset Filters
              </button>
            ) : null
          }
        >
          {devices.length > 0 ? (
            <div ref={gridRef} className="dynamic-phones-grid">
              {devices.map((device, idx) => (
                <LuxuryPhoneCard
                  key={device.id || device.slug}
                  device={device}
                  rank={rankedMode ? device.rank : null}
                  categorySlug={activeCategory}
                  rankingMode={rankingMode}
                  eager={idx < 6}
                />
              ))}
            </div>
          ) : null}

          {meta && meta.total_pages > 1 ? (
            <div className="dynamic-catalogue-pager">
              <Pager meta={meta} page={page} onChange={setPage} label="Collection pages" />
            </div>
          ) : null}
        </DataState>
      </div>
    </section>
  );
}

/** The four facts every card lists, in the same order, so cards compare at a glance. */
function cardFacts(specs) {
  return [
    ['Chip', specs.processor_name],
    [
      'Display',
      specs.display_size_inch
        ? `${specs.display_size_inch}"${specs.refresh_rate_hz ? `, ${specs.refresh_rate_hz} Hz` : ''}`
        : null,
    ],
    ['Camera', specs.camera_primary_mp ? `${specs.camera_primary_mp} MP` : null],
    [
      'Battery',
      specs.battery_mah
        ? `${specs.battery_mah} mAh${specs.charging_watt ? `, ${specs.charging_watt} W` : ''}`
        : null,
    ],
  ];
}

/** One phone: photo on the pearl stage, then rank, category score, key facts and price. */
function LuxuryPhoneCard({ device, rank, categorySlug = 'all', rankingMode = 'auto', eager = false }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { isPinned, togglePin } = useCompare();

  if (!device) return null;

  const showImage = Boolean(device.image_url) && !imageFailed;
  const pinned = isPinned(device.id) || isPinned(device.slug);
  const extra = device.extra || {};
  const specs = device.key_specs || device.specs || {};
  const scoreMeta = CATEGORY_SCORE_META[categorySlug] || null;
  const hasCategoryScore = scoreMeta && categorySlug !== 'goat' && device.categoryScore != null;
  const displayScore = hasCategoryScore ? device.categoryScore : device.overall_score;
  const scoreTag = hasCategoryScore ? scoreMeta.shortLabel : null;
  const scoreTooltip = hasCategoryScore
    ? `${scoreMeta.fullLabel}: ${Number(displayScore).toFixed(1)}/100${device.overall_score != null ? ` · Overall Rating: ${Number(device.overall_score).toFixed(1)}/100` : ''}`
    : 'RMDU Overall Score';
  const stageBadge =
    rank === 1
      ? rankingMode === 'manual'
        ? "Editor's #1"
        : 'Top Ranked'
      : !rank && device.is_featured
        ? "Editor's pick"
        : null;

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    togglePin(device);
  };

  const initials = (device.name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <article className="lux-card">
      <div className={`lux-card-media ${showImage ? 'is-photo' : ''}`}>
        <a href={deviceHref(device)} className="lux-card-media-link" aria-label={`View ${device.name}`}>
          {showImage ? (
            <img
              src={device.image_url}
              alt={device.name}
              className="lux-card-img"
              loading={eager ? 'eager' : 'lazy'}
              fetchpriority={eager ? 'high' : 'auto'}
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="lux-card-plaque" aria-hidden="true">
              <span className="lux-card-plaque-frame" />
              <span className="lux-card-fallback">{initials}</span>
              <span className="lux-card-plaque-brand">{device.brand?.name || 'RMDU'}</span>
            </div>
          )}
        </a>

        {stageBadge ? <span className="lux-card-featured">{stageBadge}</span> : null}

        <button
          type="button"
          onClick={handleCompareClick}
          className={`lux-card-pin ${pinned ? 'is-pinned' : ''}`}
          aria-label={pinned ? `Remove ${device.name} from comparison` : `Pin ${device.name} to comparison`}
          title={pinned ? 'Pinned to compare tray' : 'Add to compare'}
        >
          {pinned ? (
            <>
              <Check size={11} color="currentColor" className="inline-block mr-1" aria-hidden="true" /> Pinned
            </>
          ) : (
            <>
              <Plus size={11} color="currentColor" className="inline-block mr-1" aria-hidden="true" /> Compare
            </>
          )}
        </button>
      </div>

      <div className="lux-card-body">
        <div className="lux-card-header">
          <span className="lux-card-brand">
            {rank ? <span className="lux-card-rank">#{rank}</span> : null}
            {device.brand?.name || '—'}
          </span>
          {displayScore != null ? (
            <span className="lux-card-score" title={scoreTooltip}>
              {scoreTag ? <small className="lux-card-score-tag">{scoreTag}</small> : null}
              {Number(displayScore).toFixed(1)}
              <small>/100</small>
            </span>
          ) : null}
        </div>

        <h3 className="lux-card-title">
          <a href={deviceHref(device)} className="lux-card-title-link">
            {device.name}
          </a>
        </h3>

        <dl className="lux-card-specs">
          {cardFacts(specs).map(([label, value]) => (
            <div key={label} className="lux-chip">
              <dt>{label}</dt>
              <dd title={value || undefined}>{value || '—'}</dd>
            </div>
          ))}
        </dl>

        <div className="lux-card-foot">
          <span className="lux-price-val">{formatPrice(device.price, device.currency)}</span>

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
              Discover <span className="arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
