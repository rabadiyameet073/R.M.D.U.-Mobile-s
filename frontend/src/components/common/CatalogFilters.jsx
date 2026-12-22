/**
 * Shared catalog filter toolbar (Manual Ranking tick, Company with logo + Price band).
 *
 * Both Company and Price use one shared animated combobox primitive (`LuxuryCombobox`)
 * that smoothly reveals/retracts on desktop and glides as an accessible obsidian
 * bottom-sheet on mobile screens.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, IndianRupee, Layers, X } from 'lucide-react';
import { useAnimatedPresence } from '../../lib/useAnimatedPresence';

function brandMonogram(name = '') {
  const clean = String(name).trim();
  if (!clean) return 'RM';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Displays a manufacturer logo inside a crisp pearl studio plaque (ensuring dark
 * transparent PNGs like Apple/Samsung remain high-contrast on obsidian UI), with
 * graceful monogram fallback when missing or failed.
 */
export function BrandLogoBadge({ brand }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand?.logo_url]);

  if (!brand) {
    return (
      <span className="brand-logo-badge is-all" aria-hidden="true">
        <Layers size={12} color="currentColor" />
      </span>
    );
  }

  const showImg = Boolean(brand.logo_url) && !imgFailed;
  return (
    <span className={`brand-logo-badge ${showImg ? 'is-photo' : 'is-fallback'}`} aria-hidden="true">
      {showImg ? (
        <img
          src={brand.logo_url}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className="brand-logo-monogram">{brandMonogram(brand.name)}</span>
      )}
    </span>
  );
}

function PriceRangeBadge({ isAll = false }) {
  return (
    <span className={`brand-logo-badge ${isAll ? 'is-all' : 'is-price-badge'}`} aria-hidden="true">
      <IndianRupee size={12} color="currentColor" />
    </span>
  );
}

/**
 * Reusable accessible obsidian combobox with animated desktop popover open/close
 * and responsive mobile bottom-sheet presentation.
 */
function LuxuryCombobox({
  id,
  label,
  sheetTitle,
  options = [],
  value,
  onChange,
  loading = false,
  renderLeading,
  getCount,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { rendered, isClosing } = useAnimatedPresence(isOpen, 220);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isMobileSheet, setIsMobileSheet] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 680px)').matches),
  );
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();
  const labelId = `${id}-label`;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(max-width: 680px)');
    const sync = () => setIsMobileSheet(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const selected =
    options.find(
      (opt) =>
        opt.id === value ||
        (opt.matchValue && String(opt.matchValue).toLowerCase() === String(value).toLowerCase()),
    ) || options[0] || { id: 'all', label: 'All' };

  useEffect(() => {
    if (!isOpen) return undefined;
    if (isMobileSheet) document.body.style.overflow = 'hidden';
    const onPointerDown = (event) => {
      const target = event.target;
      if (containerRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      if (isMobileSheet) document.body.style.overflow = '';
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isMobileSheet]);

  useEffect(() => {
    if (!isOpen) return;
    const currentIndex = options.findIndex((opt) => opt.id === selected.id);
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
  }, [isOpen, options, selected.id]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  const commitChoice = (optionId) => {
    if (onChange) onChange(optionId);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setHighlightedIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const target = options[highlightedIndex];
      if (target) commitChoice(target.id);
    }
  };

  const activeOptionId =
    isOpen && highlightedIndex >= 0 && options[highlightedIndex]
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined;

  const handleContainerBlur = (event) => {
    const next = event.relatedTarget;
    if (
      isOpen &&
      !containerRef.current?.contains(next) &&
      !panelRef.current?.contains(next)
    ) {
      setIsOpen(false);
    }
  };

  const menuLayer = rendered ? (
    <>
      <div
        className={`lux-combobox-mobile-backdrop${isClosing ? ' is-closing' : ''}`}
        aria-hidden="true"
        onClick={() => setIsOpen(false)}
      />
      <div ref={panelRef} className={`brand-dropdown-panel${isClosing ? ' is-closing' : ''}`}>
        <div className="brand-dropdown-sheet-head">
          <span>{sheetTitle || `Select ${label}`}</span>
          <button
            type="button"
            className="brand-dropdown-sheet-close"
            aria-label={`Close ${label} menu`}
            onClick={() => {
              setIsOpen(false);
              triggerRef.current?.focus();
            }}
          >
            <X size={15} color="currentColor" aria-hidden="true" />
          </button>
        </div>
        <ul
          id={listboxId}
          role="listbox"
          className="brand-dropdown-list"
          aria-labelledby={labelId}
          tabIndex={-1}
          onKeyDown={handleKeyDown}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.id === selected.id;
            const isActive = idx === highlightedIndex;
            const count = getCount ? getCount(opt) : null;
            return (
              <li
                key={opt.id}
                id={`${listboxId}-opt-${idx}`}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                role="option"
                aria-selected={isSelected}
                style={{ '--opt-index': Math.min(idx, 12) }}
                className={`brand-dropdown-option${isSelected ? ' is-selected' : ''}${isActive ? ' is-active' : ''}`}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => commitChoice(opt.id)}
              >
                <span className="brand-dropdown-option-main">
                  {renderLeading(opt)}
                  <span className="brand-dropdown-option-label">{opt.label}</span>
                </span>
                <span className="brand-dropdown-option-meta">
                  {typeof count === 'number' && count > 0 ? (
                    <span className="brand-dropdown-count">{count}</span>
                  ) : null}
                  {isSelected ? (
                    <Check size={13} color="currentColor" className="brand-dropdown-check" aria-hidden="true" />
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  ) : null;

  return (
    <div className="collection-filter-group" ref={containerRef} onBlur={handleContainerBlur}>
      <span id={labelId} className="collection-filter-label">
        {label}
      </span>
      <div className={`brand-dropdown${isOpen ? ' is-open' : ''}${isClosing ? ' is-closing' : ''}`}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className="brand-dropdown-trigger"
          aria-labelledby={`${labelId} ${id}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          disabled={loading && options.length <= 1}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
        >
          <span className="brand-dropdown-current">
            {renderLeading(selected)}
            <span className="brand-dropdown-name">{selected.label}</span>
          </span>
          <ChevronDown
            size={14}
            color="currentColor"
            className={`brand-dropdown-caret ${isOpen ? 'is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {isMobileSheet && typeof document !== 'undefined'
          ? createPortal(menuLayer, document.body)
          : menuLayer}
      </div>
    </div>
  );
}

/** Accessible obsidian combobox dropdown listing active brands with logos. */
export function BrandFilterDropdown({
  id = 'brand-filter',
  brands = [],
  value = 'all',
  onChange,
  loading = false,
}) {
  const visibleBrands = useMemo(() => {
    const list = Array.isArray(brands) ? brands : [];
    return list.filter(
      (item) => item && item.name && (typeof item.device_count !== 'number' || item.device_count > 0),
    );
  }, [brands]);

  const options = useMemo(
    () => [
      { id: 'all', label: 'All Brands', brand: null },
      ...visibleBrands.map((b) => ({
        id: b.id || b.name,
        label: b.name,
        matchValue: b.name,
        brand: b,
      })),
    ],
    [visibleBrands],
  );

  return (
    <LuxuryCombobox
      id={id}
      label="Company"
      sheetTitle="Select Company"
      options={options}
      value={value}
      onChange={onChange}
      loading={loading}
      renderLeading={(opt) => <BrandLogoBadge brand={opt.brand} />}
      getCount={(opt) => opt.brand?.device_count}
    />
  );
}

/** Accessible obsidian combobox dropdown listing INR price tiers. */
export function PriceFilterDropdown({
  id = 'price-filter',
  tierOptions = [],
  value = 'all',
  onChange,
}) {
  const options = useMemo(
    () =>
      (Array.isArray(tierOptions) ? tierOptions : []).map((tier) => ({
        id: tier.id,
        label: tier.label,
      })),
    [tierOptions],
  );

  return (
    <LuxuryCombobox
      id={id}
      label="Price"
      sheetTitle="Select Price Range"
      options={options}
      value={value}
      onChange={onChange}
      renderLeading={(opt) => <PriceRangeBadge isAll={opt.id === 'all'} />}
    />
  );
}

/** Combined Manual Ranking tick, Company (Brand + logo), and Price combobox controls. */
export default function CatalogFilters({
  brands = [],
  brandsLoading = false,
  brandValue = 'all',
  onBrandChange,
  tierOptions = [],
  tierValue = 'all',
  onTierChange,
  showRankingToggle = false,
  rankingMode = 'auto',
  onRankingModeChange,
  idPrefix = 'catalog',
}) {
  const priceId = `${idPrefix}-price-filter`;
  const brandId = `${idPrefix}-brand-filter`;
  const rankId = `${idPrefix}-manual-ranking`;
  const isManual = rankingMode === 'manual';

  return (
    <div className="collection-bar-filter">
      {showRankingToggle ? (
        <label
          htmlFor={rankId}
          className={`collection-ranking-toggle${isManual ? ' is-active' : ''}`}
          title={
            isManual
              ? 'Showing curated Manual Ranking — untick for Benchmark Score order'
              : 'Showing Benchmark Score order — tick on for curated Manual Ranking'
          }
        >
          <input
            id={rankId}
            type="checkbox"
            className="collection-ranking-checkbox"
            checked={isManual}
            onChange={(event) =>
              onRankingModeChange?.(event.target.checked ? 'manual' : 'auto')
            }
          />
          <span className="collection-ranking-box" aria-hidden="true">
            {isManual ? (
              <Check size={11} color="currentColor" strokeWidth={2.5} aria-hidden="true" />
            ) : null}
          </span>
          <span className="collection-ranking-label">Manual Ranking</span>
        </label>
      ) : null}

      <BrandFilterDropdown
        id={brandId}
        brands={brands}
        value={brandValue}
        onChange={onBrandChange}
        loading={brandsLoading}
      />

      <PriceFilterDropdown
        id={priceId}
        tierOptions={tierOptions}
        value={tierValue}
        onChange={onTierChange}
      />
    </div>
  );
}
