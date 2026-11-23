import React from 'react';

const CATEGORY_COLORS = {
  budget: '#22c55e',
  gaming: '#8b5cf6',
  camera: '#ec4899',
  battery: '#f59e0b',
  'all-rounder': '#ef4444',
};

export default function AdvisorChips({ chips = [], onSelect, disabled = false }) {
  if (!chips || !chips.length) return null;

  return (
    <div className="advisor-chips-row" role="group" aria-label="Quick response options">
      {chips.map((chip, idx) => {
        const catKey = chip.value?.category;
        const color = catKey ? CATEGORY_COLORS[catKey] : null;

        return (
          <button
            key={`${chip.label}-${idx}`}
            type="button"
            className="advisor-chip"
            style={color ? { '--chip-accent': color } : undefined}
            disabled={disabled}
            onClick={() => onSelect(chip.label, chip.value)}
          >
            {color ? <span className="advisor-chip-dot" aria-hidden="true" /> : null}
            <span className="advisor-chip-text">{chip.label}</span>
          </button>
        );
      })}
    </div>
  );
}
