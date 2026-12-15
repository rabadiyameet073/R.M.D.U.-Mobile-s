/**
 * Shared catalog filter toolbar (Brand with manufacturer logo + Price band).
 *
 * Reused identically across Category pages (`DynamicPhoneSection`) and the
 * catalog Search page (`SearchPage`) so filtering stays consistent, server-driven,
 * and keyboard-accessible without duplicating brand/price UI logic.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';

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

/** Accessible obsidian combobox dropdown listing active brands with logos. */
export function BrandFilterDropdown({
  id = 'brand-filter',
  brands = [],
  value = 'all',
  onChange,
  loading = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();
  const labelId = `${id}-label`;

  const visibleBrands = useMemo(() => {
    const list = Array.isArray(brands) ? brands : [];
    return list.filter(
      (item) => item && item.name && (typeof item.device_count !== 'number' || item.device_count > 0),
    );
  }, [brands]);

  const options = useMemo(
    () => [{ id: 'all', name: 'All Brands', brand: null }, ...visibleBrands.map((b) => ({ id: b.id || b.name, name: b.name, brand: b }))],
    [visibleBrands],
  );

  const selected =
    options.find(
      (opt) =>
        opt.id === value ||
        (opt.brand && opt.brand.name && String(opt.brand.name).toLowerCase() === String(value).toLowerCase()),
    ) || options[0];

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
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
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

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
    if (isOpen && !containerRef.current?.contains(event.relatedTarget)) {
      setIsOpen(false);
    }
  };

  return (
    <div className="collection-filter-group" ref={containerRef} onBlur={handleContainerBlur}>
      <span id={labelId} className="collection-filter-label">
        Company
      </span>
      <div className={`brand-dropdown ${isOpen ? 'is-open' : ''}`}>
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
          disabled={loading && !visibleBrands.length}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={handleKeyDown}
        >
          <span className="brand-dropdown-current">
            <BrandLogoBadge brand={selected.brand} />
            <span className="brand-dropdown-name">{selected.name}</span>
          </span>
          <ChevronDown
            size={14}
            color="currentColor"
            className={`brand-dropdown-caret ${isOpen ? 'is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {isOpen ? (
          <ul
            id={listboxId}
            role="listbox"
            className="brand-dropdown-panel"
            aria-labelledby={labelId}
            tabIndex={-1}
            onKeyDown={handleKeyDown}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.id === selected.id;
              const isActive = idx === highlightedIndex;
              const count = opt.brand?.device_count;
              return (
                <li
                  key={opt.id}
                  id={`${listboxId}-opt-${idx}`}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  className={`brand-dropdown-option${isSelected ? ' is-selected' : ''}${isActive ? ' is-active' : ''}`}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => commitChoice(opt.id)}
                >
                  <span className="brand-dropdown-option-main">
                    <BrandLogoBadge brand={opt.brand} />
                    <span className="brand-dropdown-option-label">{opt.name}</span>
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
        ) : null}
      </div>
    </div>
  );
}

/** Combined Company (Brand + logo), Price, and optional Manual Ranking tick controls. */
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

      <div className="collection-filter-group">
        <label htmlFor={priceId} className="collection-filter-label">
          Price
        </label>
        <div className="collection-select-wrap">
          <select
            id={priceId}
            className="collection-select"
            aria-label="Filter by price range"
            value={tierValue}
            onChange={(event) => onTierChange?.(event.target.value)}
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
  );
}
