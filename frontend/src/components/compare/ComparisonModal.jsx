import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, EyeOff, Sparkles, Star, X } from 'lucide-react';

import CompareCell from './CompareCell';
import CompareDevicePlinths from './CompareDevicePlinths';
import ShareLinkBar from './ShareLinkBar';
import { useCompare } from '../../lib/useCompare';
import { useApi } from '../../lib/useApi';
import { useAnimatedPresence } from '../../lib/useAnimatedPresence';
import { compareHref } from '../../lib/api';
import { evaluateComparisonRow, SPEC_GROUPS, summarizeDeviceLeads } from '../../lib/compareUtils';

export default function ComparisonModal() {
  const { pinned, unpinDevice, isCompareModalOpen, closeCompareModal } = useCompare();
  const { rendered, isClosing } = useAnimatedPresence(isCompareModalOpen, 260);
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [highlightWinners, setHighlightWinners] = useState(true);
  const [priority, setPriority] = useState('all-rounder');
  const [baselineKey, setBaselineKey] = useState('');
  const [isStuck, setIsStuck] = useState(false);

  const scrollerRef = useRef(null);
  const stickySentinelRef = useRef(null);

  const deviceKeysParam = useMemo(
    () => pinned.map((d) => d.slug || d.id).filter(Boolean).join(','),
    [pinned],
  );

  /* Quiet background weighted scoring from GET /compare (cached edge/L2, zero writes) */
  const { data: serverScoreData } = useApi('/compare', {
    params: { devices: deviceKeysParam, priority },
    skip: !isCompareModalOpen || pinned.length < 2,
  });

  useEffect(() => {
    if (!baselineKey) return;
    const stillPresent = pinned.some(
      (d) => d.id === baselineKey || d.slug === baselineKey,
    );
    if (!stillPresent) setBaselineKey('');
  }, [pinned, baselineKey]);

  const shareHref = useMemo(
    () => compareHref({ devices: pinned, priority, baseline: baselineKey }),
    [pinned, priority, baselineKey],
  );

  const compareTitle = useMemo(
    () => (pinned.length ? `${pinned.map((d) => d.name).join(' vs ')} — RMDU Mobiles` : 'RMDU Comparison'),
    [pinned],
  );

  const evaluatedGroups = useMemo(
    () =>
      SPEC_GROUPS.map((group) => ({
        name: group.name,
        rows: group.rows.map((row) => evaluateComparisonRow(row, pinned, baselineKey)),
      })),
    [pinned, baselineKey],
  );

  const allRows = useMemo(
    () => evaluatedGroups.flatMap((group) => group.rows),
    [evaluatedGroups],
  );

  const { diffCount, sameCount, deviceSummary } = useMemo(() => {
    let diffs = 0;
    let sames = 0;
    allRows.forEach((r) => {
      if (r.hasDiff) diffs += 1;
      else sames += 1;
    });
    return {
      diffCount: diffs,
      sameCount: sames,
      deviceSummary: summarizeDeviceLeads(allRows, pinned, baselineKey),
    };
  }, [allRows, pinned, baselineKey]);

  const scoreMap = useMemo(
    () => Object.fromEntries((serverScoreData?.scoreboard || []).map((s) => [s.device_id, s])),
    [serverScoreData],
  );

  const baselineActive = Boolean(
    baselineKey && pinned.some((d) => d.id === baselineKey || d.slug === baselineKey),
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCompareModalOpen) {
        closeCompareModal();
      }
    };
    if (isCompareModalOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCompareModalOpen, closeCompareModal]);

  useEffect(() => {
    if (!isCompareModalOpen) {
      setIsStuck(false);
      return undefined;
    }
    const scroller = scrollerRef.current;
    const sentinel = stickySentinelRef.current;
    if (!scroller || !sentinel || typeof IntersectionObserver !== 'function') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      { root: scroller, threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isCompareModalOpen, pinned.length]);

  if (!rendered) return null;

  const modalNode = (
    <div
      className={`compare-modal-backdrop${isClosing ? ' is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Side-by-side device comparison"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeCompareModal();
      }}
    >
      <div className={`compare-modal-sheet${isClosing ? ' is-closing' : ''}`}>
        {/* Clean single-row modal header + non-wrapping close button */}
        <header className="compare-modal-header">
          <div className="compare-modal-title-group">
            <h2 className="compare-modal-title">Compare side by side</h2>
            <p className="compare-modal-sub">
              {differencesOnly
                ? `${diffCount} differing specs · ${sameCount} identical hidden`
                : `${diffCount} differences · ${sameCount} matching across ${pinned.length} devices`}
              {serverScoreData?.verdict ? ` · ${serverScoreData.verdict}` : ''}
            </p>
          </div>

          <div className="compare-modal-controls">
            <select
              aria-label="Scoring priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="compare-priority-select"
            >
              <option value="all-rounder">All-rounder</option>
              <option value="gaming">Gaming</option>
              <option value="camera">Camera</option>
              <option value="battery">Battery</option>
              <option value="value">Value</option>
            </select>

            {pinned.length >= 2 ? (
              <select
                aria-label="Compare upgrades against reference phone"
                value={baselineKey}
                onChange={(e) => setBaselineKey(e.target.value)}
                className="compare-priority-select compare-mode-select"
              >
                <option value="">Mode: Best vs Lowest</option>
                {pinned.map((d) => {
                  const key = d.slug || d.id;
                  return (
                    <option key={key} value={key}>
                      Upgrades vs {d.name}
                    </option>
                  );
                })}
              </select>
            ) : null}

            <button
              type="button"
              aria-pressed={differencesOnly}
              onClick={() => setDifferencesOnly((prev) => !prev)}
              className={`compare-toolbar-btn ${differencesOnly ? 'is-active' : ''}`}
            >
              {differencesOnly ? (
                <Check size={13} color="currentColor" aria-hidden="true" />
              ) : (
                <EyeOff size={13} color="currentColor" aria-hidden="true" />
              )}
              <span>Only Differences</span>
            </button>

            <button
              type="button"
              aria-pressed={highlightWinners}
              onClick={() => setHighlightWinners((prev) => !prev)}
              className={`compare-toolbar-btn ${highlightWinners ? 'is-active' : ''}`}
            >
              <Sparkles size={13} color="currentColor" aria-hidden="true" />
              <span>{baselineActive ? 'Show Upgrades' : 'Highlight Winners'}</span>
            </button>

            <button
              type="button"
              onClick={closeCompareModal}
              className="compare-modal-close"
              aria-label="Close comparison view"
            >
              <X size={16} color="currentColor" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Single streamlined Share + Open in New Page strip */}
        {pinned.length >= 2 ? (
          <div className="compare-modal-share-bar">
            <ShareLinkBar
              pathOrUrl={shareHref}
              openHref={shareHref}
              title={compareTitle}
            />
          </div>
        ) : null}

        {/* Scrollable table body: hero plinths scroll cleanly off, leaving compact name-only sticky thead */}
        <div
          ref={scrollerRef}
          className="compare-modal-scroller"
          style={{ '--compare-cols': Math.max(2, pinned.length) }}
        >
          <div className="compare-table-inner">
            <CompareDevicePlinths
              devices={pinned}
              summaryMap={deviceSummary}
              scoreMap={scoreMap}
              winnerDeviceId={serverScoreData?.winner_device_id}
              priority={priority}
              baselineActive={baselineActive}
              onToggleBase={setBaselineKey}
              onRemove={unpinDevice}
            />

            <div ref={stickySentinelRef} className="compare-sticky-sentinel" aria-hidden="true" />

            <table className="compare-matrix-table">
              <thead className={`compare-sticky-thead ${isStuck ? 'is-stuck' : ''}`}>
                <tr>
                  <th className="compare-sticky-corner">Specification</th>
                  {pinned.map((device) => {
                    const id = device.id || device.slug;
                    const slugOrId = device.slug || device.id;
                    const isBase = Boolean(deviceSummary[id]?.isBaseline);
                    return (
                      <th key={id} className={isBase ? 'is-baseline' : ''}>
                        <div className="compare-thead-name-row">
                          <span className="compare-thead-name" title={device.name}>
                            {device.name}
                          </span>
                          {pinned.length >= 2 ? (
                            <button
                              type="button"
                              aria-pressed={isBase}
                              onClick={() => setBaselineKey(isBase ? '' : slugOrId)}
                              className={`compare-thead-base-btn ${isBase ? 'is-active' : ''}`}
                              title={isBase ? 'Clear reference baseline' : `Compare upgrades against ${device.name}`}
                            >
                              <Star size={10} color="currentColor" aria-hidden="true" />
                              <span>{isBase ? 'Base' : 'Pin'}</span>
                            </button>
                          ) : null}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {differencesOnly && diffCount === 0 ? (
                  <tr>
                    <td colSpan={pinned.length + 1} className="compare-empty-matrix">
                      All {sameCount} specifications are identical across these phones.
                    </td>
                  </tr>
                ) : null}
                {evaluatedGroups.map((group) => {
                  const visibleRows = differencesOnly
                    ? group.rows.filter((r) => r.hasDiff)
                    : group.rows;
                  if (!visibleRows.length) return null;

                  return (
                    <React.Fragment key={group.name}>
                      <tr className="compare-group-row">
                        <td colSpan={pinned.length + 1} className="compare-group-cell">
                          {group.name}
                        </td>
                      </tr>

                      {visibleRows.map((row) => (
                        <tr
                          key={row.key}
                          className={`compare-data-row ${!row.hasDiff ? 'compare-row--equal' : ''}`}
                        >
                          <td className="compare-spec-col">
                            <div className="compare-spec-label">
                              <span>{row.label}</span>
                              {!row.hasDiff ? (
                                <span className="compare-same-tag">Same</span>
                              ) : row.mixedCurrency ? (
                                <span className="compare-same-tag">Mixed FX</span>
                              ) : null}
                            </div>
                          </td>

                          {row.cells.map((cell) => (
                            <CompareCell
                              key={cell.deviceId}
                              display={cell.display}
                              status={cell.status}
                              deltaDisplay={cell.deltaDisplay}
                              ratio={cell.ratio}
                              highlightWinners={highlightWinners}
                              baselineActive={baselineActive}
                              className="compare-data-cell"
                            />
                          ))}
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
