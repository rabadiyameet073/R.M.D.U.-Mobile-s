/**
 * E-commerce two-pane Filter & Sort drawer for SearchPage.
 *
 * Consolidates Sort + multi-brand (with manufacturer logos) + Category +
 * Price presets & custom INR bounds + Hardware specs (RAM, Storage, Battery,
 * Charging, Refresh Rate, Camera, Processor, OS, 5G, NFC, Score) behind one
 * trigger button. Every option renders strictly from live API responses.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Cpu, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';

import { useAnimatedPresence } from '../../lib/useAnimatedPresence';
import { BrandLogoBadge } from './CatalogFilters';
import CategoryIcon from './CategoryIcon';
import RmduLoader from './RmduLoader';

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance', note: 'Balanced catalog match' },
  { value: 'score_desc', label: 'Top Rated', note: 'Highest RMDU benchmark score' },
  { value: 'featured', label: "Editor's Pick", note: 'Featured models first' },
  { value: 'price_asc', label: 'Price: Low to High', note: 'Lowest budget first' },
  { value: 'price_desc', label: 'Price: High to Low', note: 'Flagships first' },
  { value: 'newest', label: 'Newest Arrivals', note: 'Recently catalogued models' },
];

export const DEFAULT_SEARCH_FILTERS = {
  sort: 'relevance',
  brands: [],
  categories: [],
  priceTier: 'all',
  minPrice: '',
  maxPrice: '',
  minRam: null,
  minStorage: null,
  minBattery: null,
  minCharging: null,
  minRefreshRate: null,
  minCamera: null,
  minScore: null,
  processors: [],
  osFamily: '',
  fiveG: false,
  nfc: false,
  featured: false,
};

const RAIL_SECTIONS = [
  { id: 'sort', label: 'Sort By' },
  { id: 'brand', label: 'Company' },
  { id: 'processor', label: 'Processor' },
  { id: 'price', label: 'Price' },
  { id: 'category', label: 'Category' },
  { id: 'memory', label: 'RAM & Storage' },
  { id: 'power', label: 'Battery & Charge' },
  { id: 'display_camera', label: 'Display & Camera' },
  { id: 'features', label: 'OS, 5G & Score' },
];

function cloneFilters(filters) {
  return {
    ...DEFAULT_SEARCH_FILTERS,
    ...filters,
    brands: Array.isArray(filters?.brands) ? [...filters.brands] : [],
    categories: Array.isArray(filters?.categories) ? [...filters.categories] : [],
    processors: Array.isArray(filters?.processors) ? [...filters.processors] : [],
  };
}

function toggleListValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function countActiveFilters(filters = DEFAULT_SEARCH_FILTERS) {
  let total = 0;
  if (filters.sort && filters.sort !== 'relevance') total += 1;
  total += filters.brands?.length || 0;
  total += filters.categories?.length || 0;
  if (filters.priceTier && filters.priceTier !== 'all') {
    if (filters.priceTier !== 'custom' || filters.minPrice !== '' || filters.maxPrice !== '') {
      total += 1;
    }
  }
  if (filters.minRam != null) total += 1;
  if (filters.minStorage != null) total += 1;
  if (filters.minBattery != null) total += 1;
  if (filters.minCharging != null) total += 1;
  if (filters.minRefreshRate != null) total += 1;
  if (filters.minCamera != null) total += 1;
  if (filters.minScore != null) total += 1;
  total += filters.processors?.length || 0;
  if (filters.osFamily) total += 1;
  if (filters.fiveG) total += 1;
  if (filters.nfc) total += 1;
  if (filters.featured) total += 1;
  return total;
}

export function filtersToApiParams(filters = DEFAULT_SEARCH_FILTERS, tierOptions = []) {
  let minPrice;
  let maxPrice;
  if (filters.priceTier === 'custom') {
    if (filters.minPrice !== '' && !Number.isNaN(Number(filters.minPrice))) {
      minPrice = Math.max(0, Number(filters.minPrice));
    }
    if (filters.maxPrice !== '' && !Number.isNaN(Number(filters.maxPrice))) {
      maxPrice = Math.max(0, Number(filters.maxPrice));
    }
  } else if (filters.priceTier && filters.priceTier !== 'all') {
    const tier = tierOptions.find((item) => item.id === filters.priceTier);
    if (tier) {
      minPrice = tier.min;
      maxPrice = tier.max;
    }
  }

  return {
    brand: filters.brands?.length ? filters.brands.join(',') : undefined,
    category: filters.categories?.length ? filters.categories.join(',') : undefined,
    min_price: minPrice,
    max_price: maxPrice,
    min_ram_gb: filters.minRam ?? undefined,
    min_storage_gb: filters.minStorage ?? undefined,
    min_battery_mah: filters.minBattery ?? undefined,
    min_charging_watt: filters.minCharging ?? undefined,
    min_refresh_rate: filters.minRefreshRate ?? undefined,
    min_camera_mp: filters.minCamera ?? undefined,
    min_score: filters.minScore ?? undefined,
    processor: filters.processors?.length ? filters.processors.join(',') : undefined,
    os_family: filters.osFamily || undefined,
    five_g: filters.fiveG ? true : undefined,
    nfc: filters.nfc ? true : undefined,
    featured: filters.featured ? true : undefined,
    sort: filters.sort || 'relevance',
  };
}

export function summarizeActiveFilters(
  filters,
  { brands = [], categories = [], facets = null, tierOptions = [] } = {},
) {
  const parts = [];
  if (filters.sort && filters.sort !== 'relevance') {
    const sortMatch = SORT_OPTIONS.find((s) => s.value === filters.sort);
    if (sortMatch) parts.push(`Sorted: ${sortMatch.label}`);
  }
  if (filters.brands?.length) {
    const names = filters.brands.map(
      (id) => brands.find((b) => b.id === id || b.name === id)?.name || id,
    );
    parts.push(names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : ''));
  }
  if (filters.categories?.length) {
    const names = filters.categories.map(
      (slug) => categories.find((c) => c.slug === slug || c.id === slug)?.name || slug,
    );
    parts.push(names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : ''));
  }
  if (filters.priceTier === 'custom' && (filters.minPrice !== '' || filters.maxPrice !== '')) {
    const minTxt = filters.minPrice !== '' ? `₹${Number(filters.minPrice).toLocaleString('en-IN')}` : '₹0';
    const maxTxt = filters.maxPrice !== '' ? `₹${Number(filters.maxPrice).toLocaleString('en-IN')}` : 'Any';
    parts.push(`${minTxt} – ${maxTxt}`);
  } else if (filters.priceTier && filters.priceTier !== 'all') {
    const tier = tierOptions.find((t) => t.id === filters.priceTier);
    if (tier) parts.push(tier.label);
  }
  if (filters.minRam != null) parts.push(`${filters.minRam}GB+ RAM`);
  if (filters.minStorage != null) {
    parts.push(filters.minStorage >= 1024 ? '1TB+ Storage' : `${filters.minStorage}GB+ Storage`);
  }
  if (filters.minBattery != null) parts.push(`${filters.minBattery.toLocaleString('en-IN')} mAh+`);
  if (filters.minCharging != null) parts.push(`${filters.minCharging}W+`);
  if (filters.minRefreshRate != null) parts.push(`${filters.minRefreshRate}Hz+`);
  if (filters.minCamera != null) parts.push(`${filters.minCamera}MP+`);
  if (filters.minScore != null) parts.push(`Score ${filters.minScore}+`);
  if (filters.processors?.length) {
    const procList = facets?.processor_families?.length
      ? facets.processor_families
      : facets?.processor_brands || [];
    const names = filters.processors.map(
      (val) => procList.find((p) => p.value === val)?.label || val,
    );
    parts.push(names.join(', '));
  }
  if (filters.osFamily) parts.push(filters.osFamily);
  if (filters.fiveG) parts.push('5G');
  if (filters.nfc) parts.push('NFC');
  if (filters.featured) parts.push("Editor's Pick");
  return parts;
}

function railSectionBadge(sectionId, draft) {
  switch (sectionId) {
    case 'sort':
      return draft.sort && draft.sort !== 'relevance' ? { dot: true } : null;
    case 'brand':
      return draft.brands.length ? { count: draft.brands.length } : null;
    case 'category':
      return draft.categories.length ? { count: draft.categories.length } : null;
    case 'price': {
      const hasPrice =
        draft.priceTier !== 'all' &&
        (draft.priceTier !== 'custom' || draft.minPrice !== '' || draft.maxPrice !== '');
      return hasPrice ? { dot: true } : null;
    }
    case 'memory': {
      const n = (draft.minRam != null ? 1 : 0) + (draft.minStorage != null ? 1 : 0);
      return n ? { count: n } : null;
    }
    case 'power': {
      const n = (draft.minBattery != null ? 1 : 0) + (draft.minCharging != null ? 1 : 0);
      return n ? { count: n } : null;
    }
    case 'display_camera': {
      const n = (draft.minRefreshRate != null ? 1 : 0) + (draft.minCamera != null ? 1 : 0);
      return n ? { count: n } : null;
    }
    case 'processor':
      return draft.processors.length ? { count: draft.processors.length } : null;
    case 'features': {
      const n =
        (draft.osFamily ? 1 : 0) +
        (draft.fiveG ? 1 : 0) +
        (draft.nfc ? 1 : 0) +
        (draft.featured ? 1 : 0) +
        (draft.minScore != null ? 1 : 0);
      return n ? { count: n } : null;
    }
    default:
      return null;
  }
}

function OptionCheckRow({
  selected,
  onClick,
  label,
  leading = null,
  note = '',
  count = null,
  radio = false,
}) {
  return (
    <button
      type="button"
      role={radio ? 'radio' : 'checkbox'}
      aria-checked={selected}
      className={`filter-option-row${selected ? ' is-selected' : ''}`}
      onClick={onClick}
    >
      <span className="filter-option-main">
        <span className={`filter-check-box${radio ? ' is-radio' : ''}${selected ? ' is-checked' : ''}`} aria-hidden="true">
          {selected ? <Check size={12} color="currentColor" strokeWidth={2.5} /> : null}
        </span>
        {leading}
        <span className="filter-option-text">
          <span className="filter-option-label">{label}</span>
          {note ? <span className="filter-option-note">{note}</span> : null}
        </span>
      </span>
      {typeof count === 'number' ? <span className="filter-option-count">{count}</span> : null}
    </button>
  );
}

function ThresholdGroup({
  title,
  options = [],
  value,
  onChange,
  anyLabel = 'Any',
  loading = false,
}) {
  if (loading && !options.length) {
    return (
      <div className="filter-pane-group">
        <h4 className="filter-pane-heading">{title}</h4>
        <RmduLoader variant="compact" size="sm" label="Loading options…" />
      </div>
    );
  }
  if (!options.length) return null;

  return (
    <div className="filter-pane-group">
      <h4 className="filter-pane-heading">{title}</h4>
      <div className="filter-option-list" role="radiogroup" aria-label={title}>
        <OptionCheckRow
          radio
          selected={value == null || value === ''}
          onClick={() => onChange(null)}
          label={anyLabel}
        />
        {options.map((opt) => (
          <OptionCheckRow
            key={String(opt.value)}
            radio
            selected={value === opt.value}
            onClick={() => onChange(value === opt.value ? null : opt.value)}
            label={opt.label}
            count={opt.count}
          />
        ))}
      </div>
    </div>
  );
}

export default function SearchFilterDrawer({
  isOpen,
  onClose,
  applied,
  onApply,
  brands = [],
  brandsLoading = false,
  categories = [],
  categoriesLoading = false,
  facets = null,
  facetsLoading = false,
  tierOptions = [],
}) {
  const [draft, setDraft] = useState(() => cloneFilters(applied));
  const [activeSection, setActiveSection] = useState('brand');
  const [brandQuery, setBrandQuery] = useState('');
  const { rendered, isClosing } = useAnimatedPresence(isOpen, 260);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const panelId = `${baseId}-panel`;
  const sheetRef = useRef(null);
  const closeRef = useRef(null);
  const panelRef = useRef(null);
  const tabRefs = useRef([]);
  const previousFocusRef = useRef(null);
  const prevOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setDraft(cloneFilters(applied));
      setBrandQuery('');
      previousFocusRef.current = document.activeElement;
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, applied]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.style.overflow = 'hidden';
    const focusTimer = setTimeout(() => closeRef.current?.focus(), 20);
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key === 'Tab' && sheetRef.current) {
        const focusables = Array.from(
          sheetRef.current.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.getAttribute('tabindex') !== '-1' && el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !sheetRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !sheetRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [isOpen]);

  const handleRailKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % RAIL_SECTIONS.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + RAIL_SECTIONS.length) % RAIL_SECTIONS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = RAIL_SECTIONS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetSection = RAIL_SECTIONS[nextIndex];
      setActiveSection(targetSection.id);
      if (panelRef.current) panelRef.current.scrollTop = 0;
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const visibleBrands = useMemo(() => {
    const clean = (Array.isArray(brands) ? brands : []).filter(
      (b) => b && b.name && (typeof b.device_count !== 'number' || b.device_count > 0),
    );
    const term = brandQuery.trim().toLowerCase();
    if (!term) return clean;
    return clean.filter((b) => b.name.toLowerCase().includes(term));
  }, [brands, brandQuery]);

  const visibleCategories = useMemo(
    () => (Array.isArray(categories) ? categories : []).filter((c) => c && c.name && c.slug),
    [categories],
  );

  const minPriceVal = draft.minPrice === '' ? null : Number(draft.minPrice);
  const maxPriceVal = draft.maxPrice === '' ? null : Number(draft.maxPrice);
  const hasNegativePrice =
    draft.priceTier === 'custom' &&
    ((minPriceVal != null && !Number.isNaN(minPriceVal) && minPriceVal < 0) ||
      (maxPriceVal != null && !Number.isNaN(maxPriceVal) && maxPriceVal < 0));
  const priceInvalid =
    hasNegativePrice ||
    (draft.priceTier === 'custom' &&
      minPriceVal != null &&
      maxPriceVal != null &&
      !Number.isNaN(minPriceVal) &&
      !Number.isNaN(maxPriceVal) &&
      minPriceVal > maxPriceVal);

  const draftCount = useMemo(() => countActiveFilters(draft), [draft]);

  if (!rendered) return null;

  const handleClearDraft = () => {
    setDraft(cloneFilters(DEFAULT_SEARCH_FILTERS));
    setBrandQuery('');
  };

  const handleApply = () => {
    if (priceInvalid) return;
    onApply?.(cloneFilters(draft));
    onClose?.();
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'sort':
        return (
          <div className="filter-pane-group">
            <h4 className="filter-pane-heading">Sort Results</h4>
            <div className="filter-option-list" role="radiogroup" aria-label="Sort results">
              {SORT_OPTIONS.map((opt) => (
                <OptionCheckRow
                  key={opt.value}
                  radio
                  selected={draft.sort === opt.value}
                  onClick={() => setDraft((prev) => ({ ...prev, sort: opt.value }))}
                  label={opt.label}
                  note={opt.note}
                />
              ))}
            </div>
          </div>
        );

      case 'brand':
        return (
          <div className="filter-pane-group">
            <div className="filter-pane-head-row">
              <h4 className="filter-pane-heading">Company / Brand</h4>
              {draft.brands.length ? (
                <button
                  type="button"
                  className="filter-pane-clear"
                  onClick={() => setDraft((prev) => ({ ...prev, brands: [] }))}
                >
                  Clear ({draft.brands.length})
                </button>
              ) : null}
            </div>

            {brands.length > 6 ? (
              <div className="filter-inline-search">
                <Search size={14} color="currentColor" aria-hidden="true" />
                <input
                  type="search"
                  value={brandQuery}
                  onChange={(event) => setBrandQuery(event.target.value)}
                  placeholder="Filter companies…"
                  aria-label="Filter companies"
                />
              </div>
            ) : null}

            {brandsLoading && !brands.length ? (
              <RmduLoader variant="compact" size="sm" label="Loading companies…" />
            ) : visibleBrands.length ? (
              <div className="filter-option-list">
                {visibleBrands.map((brand) => {
                  const brandKey = brand.id || brand.name;
                  return (
                    <OptionCheckRow
                      key={brandKey}
                      selected={draft.brands.includes(brandKey)}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          brands: toggleListValue(prev.brands, brandKey),
                        }))
                      }
                      leading={<BrandLogoBadge brand={brand} />}
                      label={brand.name}
                      count={brand.device_count}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="filter-pane-muted">No matching companies found.</p>
            )}
          </div>
        );

      case 'price': {
        const rangeMin = facets?.price_range?.min;
        const rangeMax = facets?.price_range?.max;
        return (
          <div className="filter-pane-group">
            <h4 className="filter-pane-heading">Budget Tiers</h4>
            <div className="filter-option-list" role="radiogroup" aria-label="Budget range">
              {tierOptions.map((tier) => (
                <OptionCheckRow
                  key={tier.id}
                  radio
                  selected={draft.priceTier === tier.id}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      priceTier: tier.id,
                      minPrice: tier.min != null ? String(tier.min) : '',
                      maxPrice: tier.max != null ? String(tier.max) : '',
                    }))
                  }
                  label={tier.label}
                />
              ))}
            </div>

            <div className="filter-custom-price">
              <h4 className="filter-pane-heading">Custom Price Range (₹)</h4>
              <div className="filter-price-inputs">
                <label className="filter-price-field">
                  <span>Minimum (₹)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    inputMode="numeric"
                    placeholder={rangeMin ? String(Math.floor(rangeMin)) : '0'}
                    value={draft.minPrice}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        priceTier:
                          event.target.value === '' && prev.maxPrice === '' ? 'all' : 'custom',
                        minPrice: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="filter-price-field">
                  <span>Maximum (₹)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    inputMode="numeric"
                    placeholder={rangeMax ? String(Math.ceil(rangeMax)) : 'Any'}
                    value={draft.maxPrice}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        priceTier:
                          prev.minPrice === '' && event.target.value === '' ? 'all' : 'custom',
                        maxPrice: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
              {priceInvalid ? (
                <p className="filter-drawer-error" role="alert">
                  {hasNegativePrice
                    ? 'Price values must be 0 or higher.'
                    : 'Minimum price cannot exceed maximum price.'}
                </p>
              ) : null}
            </div>
          </div>
        );
      }

      case 'category':
        return (
          <div className="filter-pane-group">
            <div className="filter-pane-head-row">
              <h4 className="filter-pane-heading">Curated Categories</h4>
              {draft.categories.length ? (
                <button
                  type="button"
                  className="filter-pane-clear"
                  onClick={() => setDraft((prev) => ({ ...prev, categories: [] }))}
                >
                  Clear ({draft.categories.length})
                </button>
              ) : null}
            </div>
            {categoriesLoading && !visibleCategories.length ? (
              <RmduLoader variant="compact" size="sm" label="Loading categories…" />
            ) : visibleCategories.length ? (
              <div className="filter-option-list">
                {visibleCategories.map((cat) => {
                  const catKey = cat.slug;
                  return (
                    <OptionCheckRow
                      key={cat.id || cat.slug}
                      selected={draft.categories.includes(catKey)}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          categories: toggleListValue(prev.categories, catKey),
                        }))
                      }
                      leading={
                        <span className="filter-cat-icon">
                          <CategoryIcon slug={cat.slug} name={cat.name} icon={cat.icon} size={15} />
                        </span>
                      }
                      label={cat.name}
                      count={cat.device_count}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="filter-pane-muted">No active categories available.</p>
            )}
          </div>
        );

      case 'memory':
        return (
          <>
            <ThresholdGroup
              title="RAM Capacity"
              anyLabel="Any RAM"
              options={facets?.ram || []}
              value={draft.minRam}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minRam: val }))}
            />
            <ThresholdGroup
              title="Internal Storage"
              anyLabel="Any Storage"
              options={facets?.storage || []}
              value={draft.minStorage}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minStorage: val }))}
            />
          </>
        );

      case 'power':
        return (
          <>
            <ThresholdGroup
              title="Battery Capacity"
              anyLabel="Any Battery"
              options={facets?.battery || []}
              value={draft.minBattery}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minBattery: val }))}
            />
            <ThresholdGroup
              title="Fast Charging"
              anyLabel="Any Charging Speed"
              options={facets?.charging || []}
              value={draft.minCharging}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minCharging: val }))}
            />
          </>
        );

      case 'display_camera':
        return (
          <>
            <ThresholdGroup
              title="Display Refresh Rate"
              anyLabel="Any Refresh Rate"
              options={facets?.refresh_rate || []}
              value={draft.minRefreshRate}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minRefreshRate: val }))}
            />
            <ThresholdGroup
              title="Primary Camera Sensor"
              anyLabel="Any Camera"
              options={facets?.camera || []}
              value={draft.minCamera}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minCamera: val }))}
            />
          </>
        );

      case 'processor': {
        const procs = facets?.processor_families?.length
          ? facets.processor_families
          : facets?.processor_brands || [];
        return (
          <div className="filter-pane-group">
            <div className="filter-pane-head-row">
              <h4 className="filter-pane-heading">Processor / Chipset</h4>
              {draft.processors.length ? (
                <button
                  type="button"
                  className="filter-pane-clear"
                  onClick={() => setDraft((prev) => ({ ...prev, processors: [] }))}
                >
                  Clear ({draft.processors.length})
                </button>
              ) : null}
            </div>
            {facetsLoading && !procs.length ? (
              <RmduLoader variant="compact" size="sm" label="Loading processor options…" />
            ) : procs.length ? (
              <div className="filter-option-list">
                {procs.map((proc) => (
                  <OptionCheckRow
                    key={proc.value}
                    selected={draft.processors.includes(proc.value)}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        processors: toggleListValue(prev.processors, proc.value),
                      }))
                    }
                    leading={
                      <span className="filter-cat-icon" aria-hidden="true">
                        <Cpu size={15} color="currentColor" aria-hidden="true" />
                      </span>
                    }
                    label={proc.label}
                    count={proc.count}
                  />
                ))}
              </div>
            ) : (
              <p className="filter-pane-muted">No processor options recorded yet.</p>
            )}
          </div>
        );
      }

      case 'features': {
        const featCounts = facets?.features || {};
        const osFamilies = facets?.os_families || [];
        return (
          <>
            <div className="filter-pane-group">
              <h4 className="filter-pane-heading">Hardware & Curation</h4>
              <div className="filter-option-list">
                <OptionCheckRow
                  selected={draft.fiveG}
                  onClick={() => setDraft((prev) => ({ ...prev, fiveG: !prev.fiveG }))}
                  label="5G Connectivity"
                  count={typeof featCounts.five_g === 'number' ? featCounts.five_g : null}
                />
                <OptionCheckRow
                  selected={draft.nfc}
                  onClick={() => setDraft((prev) => ({ ...prev, nfc: !prev.nfc }))}
                  label="NFC / Tap-to-Pay"
                  count={typeof featCounts.nfc === 'number' ? featCounts.nfc : null}
                />
                <OptionCheckRow
                  selected={draft.featured}
                  onClick={() => setDraft((prev) => ({ ...prev, featured: !prev.featured }))}
                  label="Editor's Pick (Featured)"
                  count={typeof featCounts.featured === 'number' ? featCounts.featured : null}
                />
              </div>
            </div>

            <ThresholdGroup
              title="Operating System"
              anyLabel="Any OS"
              options={osFamilies}
              value={draft.osFamily || null}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, osFamily: val || '' }))}
            />

            <ThresholdGroup
              title="RMDU Benchmark Rating"
              anyLabel="Any Rating"
              options={facets?.score || []}
              value={draft.minScore}
              loading={facetsLoading}
              onChange={(val) => setDraft((prev) => ({ ...prev, minScore: val }))}
            />
          </>
        );
      }

      default:
        return null;
    }
  };

  const drawerNode = (
    <div
      className={`filter-drawer-backdrop${isClosing ? ' is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={sheetRef}
        className={`filter-drawer-sheet${isClosing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="filter-drawer-header">
          <div className="filter-drawer-title-group">
            <SlidersHorizontal size={16} color="currentColor" aria-hidden="true" />
            <div>
              <h3 id={titleId} className="filter-drawer-title">
                Filters &amp; Sort
              </h3>
              <p className="filter-drawer-sub">
                {draftCount > 0
                  ? `${draftCount} selection${draftCount === 1 ? '' : 's'} ready to apply`
                  : 'Refine by brand, budget, specs, and RMDU score'}
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            className="filter-drawer-close"
            aria-label="Close filters"
            onClick={onClose}
          >
            <X size={18} color="currentColor" aria-hidden="true" />
          </button>
        </header>

        <div className="filter-drawer-body">
          <div
            className="filter-drawer-rail"
            role="tablist"
            aria-orientation="vertical"
            aria-label="Filter categories"
          >
            {RAIL_SECTIONS.map((section, idx) => {
              const badge = railSectionBadge(section.id, draft);
              const isSelected = activeSection === section.id;
              const tabId = `${baseId}-tab-${section.id}`;
              return (
                <button
                  key={section.id}
                  id={tabId}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={panelId}
                  tabIndex={isSelected ? 0 : -1}
                  className={`filter-rail-tab${isSelected ? ' is-active' : ''}`}
                  onClick={() => {
                    setActiveSection(section.id);
                    if (panelRef.current) panelRef.current.scrollTop = 0;
                  }}
                  onKeyDown={(event) => handleRailKeyDown(event, idx)}
                >
                  <span className="filter-rail-label">{section.label}</span>
                  {badge?.count ? (
                    <span className="filter-rail-count">{badge.count}</span>
                  ) : badge?.dot ? (
                    <span className="filter-rail-dot" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            id={panelId}
            ref={panelRef}
            className="filter-drawer-panel"
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${activeSection}`}
          >
            <div key={activeSection} className="filter-pane-content">
              {renderSection()}
            </div>
          </div>
        </div>

        <footer className="filter-drawer-footer">
          <button
            type="button"
            className="lux-btn-retail filter-drawer-reset"
            disabled={draftCount === 0}
            onClick={handleClearDraft}
          >
            <RotateCcw size={13} color="currentColor" aria-hidden="true" />
            <span>Clear All</span>
          </button>

          <button
            type="button"
            className="filter-drawer-apply"
            disabled={priceInvalid}
            onClick={handleApply}
          >
            <span>{draftCount > 0 ? `Apply Filters (${draftCount})` : 'Apply Filters'}</span>
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawerNode, document.body) : drawerNode;
}
