import React from 'react';
import { BRANDS } from '../../lib/mockData';

export const SORT_OPTIONS = [
  { id: 'relevance', label: 'Default Ranking' },
  { id: 'score_desc', label: 'Highest Rated' },
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
];

export default function FilterBar({
  selectedBrand,
  onBrandChange,
  maxPrice,
  onMaxPriceChange,
  sortBy,
  onSortChange,
  totalResults,
  onReset,
}) {
  const isFiltered = Boolean(selectedBrand || maxPrice < 160000 || sortBy !== 'relevance');

  return (
    <div className="w-full bg-[#0F0F16]/90 border border-white/10 rounded-2xl p-4 sm:p-5 mb-8 backdrop-blur-xl shadow-xl">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5">
        {/* Brand pills */}
        <div className="flex-1 overflow-x-auto py-1">
          <div className="flex items-center gap-1.5 min-w-max">
            <button
              onClick={() => onBrandChange('')}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                !selectedBrand
                  ? 'bg-amber-400 text-black font-semibold shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                  : 'bg-white/5 text-white/70 hover:bg-white/10 border border-white/10'
              }`}
            >
              All Brands
            </button>
            {BRANDS.map((b) => (
              <button
                key={b.id}
                onClick={() => onBrandChange(selectedBrand === b.slug ? '' : b.slug)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                  selectedBrand === b.slug
                    ? 'bg-amber-400 text-black font-semibold shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                    : 'bg-white/5 text-white/70 hover:bg-white/10 border border-white/10'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>

        {/* Budget slider & Sort */}
        <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
          {/* Budget slider */}
          <div className="flex items-center gap-3 w-full sm:w-auto bg-white/[0.03] border border-white/10 px-3.5 py-1.5 rounded-xl">
            <span className="text-xs text-white/50 shrink-0">Max Budget:</span>
            <input
              type="range"
              min="15000"
              max="160000"
              step="5000"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(Number(e.target.value))}
              className="accent-amber-400 w-28 sm:w-32 cursor-pointer"
            />
            <span className="text-xs font-bold text-amber-400 min-w-[70px] text-right">
              {maxPrice >= 160000 ? 'Any Price' : `₹${(maxPrice / 1000).toFixed(0)}k`}
            </span>
          </div>

          {/* Sort dropdown */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="w-full sm:w-auto text-xs bg-white/[0.04] text-white border border-white/10 rounded-xl px-3 py-2 outline-none focus:border-amber-400/50 transition-colors"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#0F0F16] text-white">
                  {opt.label}
                </option>
              ))}
            </select>

            {isFiltered && (
              <button
                onClick={onReset}
                className="text-xs text-white/40 hover:text-white px-2 py-1 underline transition-colors shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {totalResults !== undefined && (
        <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-white/40">
          <span>
            Showing <strong className="text-white/80">{totalResults}</strong> smartphones
          </span>
          {isFiltered && <span className="text-amber-400/80">Filtered selection</span>}
        </div>
      )}
    </div>
  );
}
