/**
 * Shareable server-side comparison page — `/compare?devices=slug1,slug2&priority=...`
 * (also maintains legacy `/compare/<sessionId>` links).
 *
 * Designed in Rolls-Royce architectural harmony: wrapped in `<StorefrontCurtainShell>`,
 * centered bespoke hero header, unified command deck + single share control, non-sticky
 * studio device plinths that scroll cleanly away, and a 48px name-only sticky header
 * locking beneath the top navbar so specification values command the viewport.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, EyeOff, Sparkles, Star } from 'lucide-react';

import CompareCell from './compare/CompareCell';
import CompareDevicePlinths from './compare/CompareDevicePlinths';
import ShareLinkBar from './compare/ShareLinkBar';
import DataState, { EmptyState } from './DataState';
import StorefrontCurtainShell from './common/StorefrontCurtainShell';
import { compareHref } from '../lib/api';
import { evaluateServerRow, summarizeDeviceLeads } from '../lib/compareUtils';
import { useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';
import { useCompare } from '../lib/useCompare';

const PRIORITIES = [
  ['all-rounder', 'All-rounder'],
  ['gaming', 'Gaming'],
  ['camera', 'Camera'],
  ['battery', 'Battery'],
  ['value', 'Value'],
];

export default function ComparePage({
  sessionId = '',
  deviceIds = [],
  initialPriority = 'all-rounder',
  initialBaseline = '',
}) {
  const { pinned } = useCompare();
  const [priority, setPriority] = useState(initialPriority || 'all-rounder');
  const [baselineKey, setBaselineKey] = useState(initialBaseline || '');
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [highlightWinners, setHighlightWinners] = useState(true);
  const [isStuck, setIsStuck] = useState(false);
  const stickySentinelRef = useRef(null);

  useEffect(() => {
    setPriority(initialPriority || 'all-rounder');
  }, [initialPriority]);

  useEffect(() => {
    setBaselineKey(initialBaseline || '');
  }, [initialBaseline]);

  const effectiveDevices = useMemo(() => {
    if (Array.isArray(deviceIds) && deviceIds.length >= 2) return deviceIds;
    if (!sessionId && pinned.length >= 2) {
      return pinned.map((d) => d.slug || d.id).filter(Boolean);
    }
    return [];
  }, [deviceIds, sessionId, pinned]);

  const useQueryMode = effectiveDevices.length >= 2;
  const endpoint = useQueryMode
    ? '/compare'
    : sessionId
      ? `/compare/${encodeURIComponent(sessionId)}`
      : null;

  const queryParams = useQueryMode
    ? { devices: effectiveDevices.join(','), priority }
    : { priority };

  const { data, error, loading, refetch } = useApi(endpoint, {
    params: queryParams,
    skip: !endpoint,
  });

  const devices = data?.devices || [];
  const canonicalSharePath = useMemo(() => {
    if (devices.length >= 2) {
      return compareHref({ devices, priority, baseline: baselineKey });
    }
    if (useQueryMode) {
      return compareHref({ devices: effectiveDevices, priority, baseline: baselineKey });
    }
    if (sessionId) {
      return `/compare/${encodeURIComponent(sessionId)}`;
    }
    return '/compare';
  }, [devices, useQueryMode, effectiveDevices, priority, baselineKey, sessionId]);

  /* Keep browser URL query string in sync as user adjusts Priority or Reference Base. */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      canonicalSharePath.startsWith('/compare?') &&
      `${window.location.pathname}${window.location.search}` !== canonicalSharePath
    ) {
      window.history.replaceState({}, '', canonicalSharePath);
    }
  }, [canonicalSharePath]);

  const title = devices.length
    ? devices.map((d) => d.name).join(' vs ')
    : 'Compare smartphones';

  useDocumentHead({
    title,
    description: data?.verdict || 'Server-scored head-to-head smartphone comparison on RMDU Mobiles.',
    path: canonicalSharePath,
  });

  const notFound =
    (!useQueryMode && !sessionId) ||
    error?.code === 'comparison_not_found' ||
    error?.code === 'device_not_found' ||
    error?.code === 'invalid_compare_devices';

  const allRows = data?.rows || [];
  const scoreMap = useMemo(
    () => Object.fromEntries((data?.scoreboard || []).map((s) => [s.device_id, s])),
    [data],
  );

  const baselineActive = Boolean(
    baselineKey &&
      devices.some(
        (d) =>
          String(d.id || '').toLowerCase() === baselineKey.toLowerCase() ||
          String(d.slug || '').toLowerCase() === baselineKey.toLowerCase(),
      ),
  );

  const evaluatedRows = useMemo(
    () =>
      allRows.map((row) => ({
        ...row,
        evaluatedCells: evaluateServerRow(row, devices, baselineKey),
      })),
    [allRows, devices, baselineKey],
  );

  const { diffCount, sameCount, groupedSections } = useMemo(() => {
    let diffs = 0;
    let sames = 0;
    const buckets = new Map();
    evaluatedRows.forEach((row) => {
      if (row.has_diff !== false) diffs += 1;
      else sames += 1;
      if (differencesOnly && row.has_diff === false) return;
      const groupName = row.group || 'Specifications';
      if (!buckets.has(groupName)) buckets.set(groupName, []);
      buckets.get(groupName).push(row);
    });
    return {
      diffCount: diffs,
      sameCount: sames,
      groupedSections: Array.from(buckets.entries()).map(([name, rows]) => ({ name, rows })),
    };
  }, [evaluatedRows, differencesOnly]);

  const leadSummary = useMemo(
    () => summarizeDeviceLeads(evaluatedRows, devices, baselineKey),
    [evaluatedRows, devices, baselineKey],
  );

  useEffect(() => {
    const sentinel = stickySentinelRef.current;
    if (!sentinel || typeof IntersectionObserver !== 'function') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      { rootMargin: '-68px 0px 0px 0px', threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [devices.length, data]);

  const shellMotionKey = useMemo(
    () => `compare:${effectiveDevices.join(',') || sessionId || 'empty'}`,
    [effectiveDevices, sessionId],
  );

  return (
    <StorefrontCurtainShell
      className="compare-page"
      navAction={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }}
      motionKey={shellMotionKey}
    >
      <div className="compare-stage">
        {notFound ? (
          <div className="compare-wrap">
            <EmptyState
              title="No comparison selected."
              hint="Pin 2 to 4 phones from any category or search page, or pass ?devices=slug1,slug2 in the URL."
            />
          </div>
        ) : (
          <div className="compare-wrap">
            <DataState
              loading={loading && !data}
              error={error}
              onRetry={refetch}
              errorLabel="Comparison could not load."
              label="Scoring devices…"
            >
              {data ? (
                <>
                  {/* Centered Rolls-Royce Bespoke Editorial Hero */}
                  <header className="compare-page-hero">
                    <p className="compare-page-eyebrow">Bespoke Intelligence · Head-to-Head</p>
                    <h1 className="compare-page-title">
                      {devices.map((device, index) => (
                        <React.Fragment key={device.id}>
                          {index > 0 ? <span className="compare-hero-vs">vs</span> : null}
                          <span>{device.name}</span>
                        </React.Fragment>
                      ))}
                    </h1>
                    <div className="compare-hero-rule" aria-hidden="true" />
                    {data.verdict ? <p className="compare-page-verdict">{data.verdict}</p> : null}
                    <p className="compare-page-counts">
                      {differencesOnly
                        ? `Showing ${diffCount} differing specifications · ${sameCount} identical hidden`
                        : `${diffCount} differences · ${sameCount} matching specifications`}
                    </p>
                  </header>

                  {/* Unified Configurator Command Deck + Single Share Action */}
                  <section className="compare-command-deck" aria-label="Comparison configuration and sharing">
                    <div className="compare-command-controls">
                      <select
                        aria-label="Comparison priority"
                        className="compare-priority-select"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                      >
                        {PRIORITIES.map(([val, label]) => (
                          <option key={val} value={val}>
                            Priority: {label}
                          </option>
                        ))}
                      </select>

                      {devices.length >= 2 ? (
                        <select
                          aria-label="Compare upgrades against reference phone"
                          className="compare-priority-select compare-mode-select"
                          value={baselineKey}
                          onChange={(e) => setBaselineKey(e.target.value)}
                        >
                          <option value="">Mode: Best vs Lowest</option>
                          {devices.map((d) => {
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
                    </div>

                    <ShareLinkBar pathOrUrl={canonicalSharePath} title={`${title} — RMDU Mobiles`} />
                  </section>

                  {/* Non-sticky Studio Plinth Stage + Compact Sticky Name-Only Ledger */}
                  <section
                    className="compare-matrix-shell"
                    style={{ '--compare-cols': Math.max(2, devices.length) }}
                    aria-label="Specification comparison matrix"
                  >
                    <div className="compare-matrix-wrap">
                      <div className="compare-table-inner">
                        <CompareDevicePlinths
                          devices={devices}
                          summaryMap={leadSummary}
                          scoreMap={scoreMap}
                          winnerDeviceId={data.winner_device_id}
                          priority={priority}
                          baselineActive={baselineActive}
                          onToggleBase={setBaselineKey}
                          linkToDevice
                        />

                        <div
                          ref={stickySentinelRef}
                          className="compare-sticky-sentinel"
                          aria-hidden="true"
                        />

                        {evaluatedRows.length ? (
                          <table className="compare-matrix-table compare-matrix-table--page">
                            <thead className={`compare-sticky-thead ${isStuck ? 'is-stuck' : ''}`}>
                              <tr>
                                <th className="compare-sticky-corner">Specification</th>
                                {devices.map((device) => {
                                  const slugOrId = device.slug || device.id;
                                  const isBase = Boolean(leadSummary[device.id]?.isBaseline);
                                  return (
                                    <th key={device.id} className={isBase ? 'is-baseline' : ''}>
                                      <div className="compare-thead-name-row">
                                        <span className="compare-thead-name" title={device.name}>
                                          {device.name}
                                        </span>
                                        {devices.length >= 2 ? (
                                          <button
                                            type="button"
                                            aria-pressed={isBase}
                                            onClick={() => setBaselineKey(isBase ? '' : slugOrId)}
                                            className={`compare-thead-base-btn ${isBase ? 'is-active' : ''}`}
                                            title={
                                              isBase
                                                ? 'Clear reference baseline'
                                                : `Compare upgrades against ${device.name}`
                                            }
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
                              {differencesOnly && groupedSections.length === 0 ? (
                                <tr>
                                  <td colSpan={devices.length + 1} className="compare-empty-matrix">
                                    All specifications match identically across these devices.
                                  </td>
                                </tr>
                              ) : null}
                              {groupedSections.map((group) => (
                                <React.Fragment key={group.name}>
                                  <tr className="compare-group-row">
                                    <td colSpan={devices.length + 1} className="compare-group-cell">
                                      {group.name}
                                    </td>
                                  </tr>
                                  {group.rows.map((row) => (
                                    <tr
                                      key={row.key}
                                      className={`compare-data-row ${
                                        row.has_diff === false ? 'compare-row--equal' : ''
                                      }`}
                                    >
                                      <td className="compare-spec-col">
                                        <div className="compare-spec-label">
                                          <span>{row.label}</span>
                                          {row.has_diff === false ? (
                                            <span className="compare-same-tag">Same</span>
                                          ) : row.key === 'price' &&
                                            row.has_diff &&
                                            !(row.winner_device_ids || []).length ? (
                                            <span className="compare-same-tag">Mixed FX</span>
                                          ) : null}
                                        </div>
                                      </td>
                                      {row.evaluatedCells.map((cell) => (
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
                              ))}
                            </tbody>
                          </table>
                        ) : null}
                      </div>
                    </div>
                  </section>
                </>
              ) : null}
            </DataState>
          </div>
        )}
      </div>
    </StorefrontCurtainShell>
  );
}
