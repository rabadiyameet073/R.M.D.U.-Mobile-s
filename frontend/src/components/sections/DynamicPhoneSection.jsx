/**
 * DynamicPhoneSection — Category collection & catalog showcase, read live from the API.
 *
 * When rendered on a dedicated CategoryPage (`initialCategory` is a category
 * slug), only that category's phones are displayed with ONE minimalist Price
 * Filter tucked at the top-right corner (no cross-category switcher tabs,
 * extra toolbar inputs, or device-count badges).
 *
 * Filtering and ranking remain 100% server-driven:
 * - Default ("All Prices"): `GET /site/categories/{slug}` (admin's exact rank order)
 * - Price tier selected: `GET /devices?category={slug}&min_price=...&max_price=...`
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Plus,
  Cpu,
  Smartphone,
  Camera,
  Battery,
} from 'lucide-react';

import DataState, { EmptyState } from '../DataState';
import Pager from '../Pager';
import { useApi } from '../../lib/useApi';
import { deviceHref, formatPrice } from '../../lib/api';
import { useCompare } from '../../lib/useCompare';
import { budgetTiers, useSiteSettings } from '../../lib/useSiteSettings';

const PAGE_SIZE = 12;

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
  const [page, setPage] = useState(1);

  useEffect(() => {
    setActiveCategory(initialCategory || 'all');
    setActiveTier('all');
    setPage(1);
  }, [initialCategory]);

  const { settings } = useSiteSettings();
  const tierOptions = useMemo(
    () => budgetTiers(settings, { withAll: true, allLabel: 'All Prices' }),
    [settings],
  );
  const tier = tierOptions.find((item) => item.id === activeTier) || tierOptions[0];

  /* Default view honors admin manual ranking via `/site/categories/{slug}`.
   * Selecting a price tier queries `/devices` server-side for that category. */
  const rankedMode = activeCategory !== 'all' && activeTier === 'all';

  const ranked = useApi(
    rankedMode ? `/site/categories/${encodeURIComponent(activeCategory)}` : null,
    { params: { page, page_size: PAGE_SIZE } },
  );
  const filtered = useApi(rankedMode ? null : '/devices', {
    params: {
      category: activeCategory !== 'all' ? activeCategory : undefined,
      min_price: tier?.min,
      max_price: tier?.max,
      sort: 'featured',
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
  const resolvedName = categoryName || data?.name || (lockedCategory ? initialCategory : 'Curated Collection');

  const handleTierChange = (tierId) => {
    setActiveTier(tierId);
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

        {/* ── Single Category Collection Header + Right-Corner Price Filter ── */}
        <div className="collection-bar">
          <div className="collection-bar-copy">
            <p className="collection-bar-eyebrow">Curated Selection</p>
            <h2 className="collection-bar-title">{resolvedName}</h2>
          </div>

          <div className="collection-bar-filter">
            <label htmlFor="price-filter" className="collection-filter-label">
              Price
            </label>
            <div className="collection-select-wrap">
              <select
                id="price-filter"
                className="collection-select"
                aria-label="Filter by price range"
                value={activeTier}
                onChange={(e) => handleTierChange(e.target.value)}
              >
                {tierOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ── Devices Gallery ── */}
        <DataState
          loading={loading && !devices.length}
          error={error}
          onRetry={refetch}
          errorLabel="Could not load smartphone collection."
          label="Loading curated models…"
          empty={!loading && !error && devices.length === 0}
          emptyTitle="No models in this price band"
          emptyHint="Select All Prices to view the full ranked collection."
        >
          {devices.length > 0 ? (
            <div className="dynamic-phones-grid">
              {devices.map((device, idx) => (
                <LuxuryPhoneCard
                  key={device.id || device.slug}
                  device={device}
                  rank={rankedMode ? device.rank : null}
                  eager={idx < 6}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No models in this price band."
              hint="Select All Prices above to inspect the full ranked selection."
            />
          )}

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

/**
 * Editorial showroom phone card: matte obsidian canvas, crisp 0px borders,
 * vertical 1px champagne left hairline, quiet monochrome specifications, and
 * architectural price/action footer.
 */
function LuxuryPhoneCard({ device, rank, eager = false }) {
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
              fetchPriority={eager ? 'high' : 'auto'}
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

        {rank ? <span className="lux-card-rank">#{rank}</span> : null}
        {device.is_featured ? <span className="lux-card-featured">Editor Pick</span> : null}

        <button
          type="button"
          onClick={handleCompareClick}
          className={`lux-card-pin ${pinned ? 'is-pinned' : ''}`}
          aria-label={pinned ? `Remove ${device.name} from comparison` : `Pin ${device.name} to comparison`}
          title={pinned ? 'Pinned to compare tray' : 'Add to compare'}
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

      <div className="lux-card-body">
        <div className="lux-card-header">
          <span className="lux-card-brand">{device.brand?.name || 'RMDU Verified'}</span>
          {device.overall_score ? (
            <span className="lux-card-score" title="RMDU Benchmark Score">
              {Number(device.overall_score).toFixed(1)}
              <small>/100</small>
            </span>
          ) : null}
        </div>

        <h3 className="lux-card-title">
          <a href={deviceHref(device)} className="lux-card-title-link">
            {device.name}
          </a>
        </h3>

        <ul className="lux-card-specs" aria-label="Key Specifications">
          {specs.processor_name ? (
            <li className="lux-chip" title="Processor">
              <Cpu size={11} strokeWidth={1.4} className="inline-block mr-1" />
              {specs.processor_name}
            </li>
          ) : null}
          {specs.display_size_inch ? (
            <li className="lux-chip" title="Display">
              <Smartphone size={11} strokeWidth={1.4} className="inline-block mr-1" />
              {specs.display_size_inch}&quot; {specs.refresh_rate_hz ? `${specs.refresh_rate_hz}Hz` : ''}
            </li>
          ) : null}
          {specs.camera_primary_mp ? (
            <li className="lux-chip" title="Primary Camera">
              <Camera size={11} strokeWidth={1.4} className="inline-block mr-1" />
              {specs.camera_primary_mp}MP
            </li>
          ) : null}
          {specs.battery_mah ? (
            <li className="lux-chip" title="Battery & Charging">
              <Battery size={11} strokeWidth={1.4} className="inline-block mr-1" />
              {specs.battery_mah}mAh {specs.charging_watt ? `· ${specs.charging_watt}W` : ''}
            </li>
          ) : null}
          {specs.five_g ? (
            <li className="lux-chip" title="5G Connectivity">
              5G
            </li>
          ) : null}
        </ul>

        <div className="lux-card-foot">
          <div className="lux-card-pricing">
            <span className="lux-price-label">Price</span>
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
              Discover <span className="arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
