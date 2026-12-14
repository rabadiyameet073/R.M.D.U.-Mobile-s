/**
 * Shared cell renderer for both ComparisonModal and ComparePage.
 *
 * Clearly visualizes per-parameter upgrades, downgrades, ties, and baselines:
 * - Standard mode: Emerald `▲ Best · +delta`, Champagne `= Tied`, Soft Rose `▼ Lowest · -gap`
 * - Baseline mode: Anchored `★ Base`, Emerald `▲ Upgrade · +delta`, Soft Rose `▼ Downgrade · -gap`
 */

import React from 'react';
import { ArrowDown, ArrowUp, Equal, Star } from 'lucide-react';

export default function CompareCell({
  display = '—',
  status = 'neutral',
  deltaDisplay = null,
  ratio = null,
  highlightWinners = true,
  baselineActive = false,
  className = '',
}) {
  const activeStatus =
    status === 'baseline'
      ? 'baseline'
      : highlightWinners
        ? status
        : status === 'missing'
          ? 'missing'
          : status === 'equal'
            ? 'equal'
            : 'neutral';

  const bestLabel = baselineActive ? 'Upgrade' : 'Best';
  const lowLabel = baselineActive ? 'Downgrade' : 'Lowest';

  return (
    <td className={`compare-cell compare-cell--${activeStatus} ${className}`.trim()}>
      <div className="compare-cell-inner">
        <span className="compare-cell-val">{display}</span>

        {status === 'baseline' ? (
          <span className="compare-badge compare-badge--baseline">
            <Star size={10} color="currentColor" aria-hidden="true" />
            <span>Reference Base</span>
          </span>
        ) : null}

        {highlightWinners && status === 'leading' ? (
          <span className="compare-badge compare-badge--leading">
            <ArrowUp size={11} color="currentColor" aria-hidden="true" />
            <span>{bestLabel}{deltaDisplay ? ` · ${deltaDisplay}` : ''}</span>
          </span>
        ) : null}

        {highlightWinners && status === 'tied' ? (
          <span className="compare-badge compare-badge--tied">
            <Equal size={11} color="currentColor" aria-hidden="true" />
            <span>Tied</span>
          </span>
        ) : null}

        {highlightWinners && status === 'trailing' ? (
          <span className="compare-badge compare-badge--trailing">
            <ArrowDown size={11} color="currentColor" aria-hidden="true" />
            <span>{lowLabel}{deltaDisplay ? ` · ${deltaDisplay}` : ''}</span>
          </span>
        ) : null}

        {baselineActive && highlightWinners && status === 'equal' ? (
          <span className="compare-badge compare-badge--equal">
            <Equal size={10} color="currentColor" aria-hidden="true" />
            <span>Same</span>
          </span>
        ) : null}

        {highlightWinners && typeof ratio === 'number' ? (
          <span className="compare-bar-track" aria-hidden="true">
            <span
              className="compare-bar-fill"
              style={{ width: `${Math.round(ratio * 100)}%` }}
            />
          </span>
        ) : null}
      </div>
    </td>
  );
}
