/**
 * Shareable server-side comparison page — `/compare?devices=slug1,slug2&priority=...`
 * (also maintains legacy `/compare/<sessionId>` links).
 *
 * Uses query parameters (`devices`, `priority`, `base`) so shared URLs display readable
 * smartphone names cleanly, require no database write, remain bookmarkable/visible
 * at all times below the toolbar, and evaluate Upgrades & Downgrades per parameter.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, EyeOff, Sparkles, Star } from 'lucide-react';

import CompareCell from './compare/CompareCell';
import ShareLinkBar from './compare/ShareLinkBar';
import DataState, { EmptyState } from './DataState';
import SiteNav from './SiteNav';
import HomeFooter from './home/HomeFooter';
import { compareHref, deviceHref, formatPrice } from '../lib/api';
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
    if (canonicalSharePath.startsWith('/compare?') && `${window.location.pathname}${window.location.search}` !== canonicalSharePath) {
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
  const scoreMap = Object.fromEntries((data?.scoreboard || []).map((s) => [s.device_id, s]));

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

  const visibleRows = useMemo(
    () => (differencesOnly ? evaluatedRows.filter((row) => row.has_diff !== false) : evaluatedRows),
    [evaluatedRows, differencesOnly],
  );

  const leadSummary = useMemo(
    () => summarizeDeviceLeads(evaluatedRows, devices, baselineKey),
    [evaluatedRows, devices, baselineKey],
  );

  return (
    <div className="device-page">
      <SiteNav action={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }} />

      <div className="device-wrap">
        {notFound ? (
          <EmptyState
            title="No comparison selected."
            hint="Pin 2 to 4 phones from any category or search page, or pass ?devices=slug1,slug2 in the URL."
          />
        ) : (
          <DataState
            loading={loading && !data}
            error={error}
            onRetry={refetch}
            errorLabel="Comparison could not load."
            label="Scoring devices…"
          >
            {data ? (
              <>
                <header className="account-head">
                  <div>
                    <p className="device-head-brand">Live comparison scoreboard</p>
                    <h1 className="device-head-title">{title}</h1>
                    {data.verdict ? <p className="data-state-label">{data.verdict}</p> : null}
                  </div>
                  <div className="compare-matrix-controls">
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
                        className="compare-priority-select"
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
                  </div>
                </header>

                {/* Always-visible readable share URL box directly below header */}
                <ShareLinkBar pathOrUrl={canonicalSharePath} title={`${title} — RMDU Mobiles`} />

                <section className="compare-scoreboard">
                  {devices.map((device) => {
                    const entry = scoreMap[device.id];
                    const isWinner = data.winner_device_id === device.id || entry?.is_winner;
                    const leads = leadSummary[device.id] || { leads: 0, ties: 0, lags: 0, isBaseline: false };
                    const slugOrId = device.slug || device.id;
                    const isBase = leads.isBaseline;
                    return (
                      <article
                        key={device.id}
                        className={`compare-score-card ${isWinner ? 'is-winner' : ''} ${isBase ? 'is-baseline' : ''}`.trim()}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {isWinner ? (
                            <span className="compare-winner-tag">
                              <Award size={12} color="currentColor" aria-hidden="true" /> Top pick for {priority}
                            </span>
                          ) : <span />}

                          <button
                            type="button"
                            aria-pressed={isBase}
                            onClick={() => setBaselineKey(isBase ? '' : slugOrId)}
                            className={`compare-base-btn ${isBase ? 'is-active' : ''}`}
                          >
                            {isBase ? 'Base ✓' : 'Set Base'}
                          </button>
                        </div>

                        <a href={deviceHref(device)} className="account-row-title">
                          {device.name}
                        </a>
                        <p className="account-row-meta">{formatPrice(device.price, device.currency)}</p>
                        {entry ? (
                          <p className="compare-weighted-score">
                            Weighted {Number(entry.weighted_score).toFixed(1)} / 100
                          </p>
                        ) : null}

                        <div className="compare-summary-pills compare-summary-pills--left">
                          {isBase ? (
                            <span className="compare-summary-base">
                              <Star size={10} color="currentColor" aria-hidden="true" />
                              Reference Base
                            </span>
                          ) : baselineActive ? (
                            <>
                              {leads.leads > 0 ? (
                                <span className="compare-summary-lead">
                                  {leads.leads} {leads.leads === 1 ? 'Upgrade' : 'Upgrades'}
                                </span>
                              ) : null}
                              {leads.lags > 0 ? (
                                <span className="compare-summary-lag">
                                  {leads.lags} {leads.lags === 1 ? 'Downgrade' : 'Downgrades'}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <>
                              {leads.leads > 0 ? (
                                <span className="compare-summary-lead">{leads.leads} Spec Leads</span>
                              ) : null}
                              {leads.ties > 0 ? (
                                <span className="compare-summary-tie">{leads.ties} Tied</span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>

                {evaluatedRows.length ? (
                  <section className="device-panel">
                    <div className="compare-matrix-head">
                      <h2 className="device-panel-title" style={{ marginBottom: 0 }}>Specification matrix</h2>
                      <div className="compare-matrix-controls">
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
                    </div>

                    <div className="dynamic-phones-table-wrap">
                      <table className="dynamic-phones-table">
                        <thead>
                          <tr>
                            <th className="compare-sticky-col">Specification</th>
                            {devices.map((device) => (
                              <th key={device.id}>{device.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {differencesOnly && visibleRows.length === 0 ? (
                            <tr>
                              <td colSpan={devices.length + 1} style={{ textAlign: 'center', padding: '28px' }}>
                                All specifications match identically across these devices.
                              </td>
                            </tr>
                          ) : null}
                          {visibleRows.map((row) => (
                            <tr key={row.key} className={row.has_diff === false ? 'compare-row--equal' : ''}>
                              <td className="compare-sticky-col">
                                <div className="compare-spec-label">
                                  <span>{row.label}</span>
                                  {row.has_diff === false ? (
                                    <span className="compare-same-tag">Same</span>
                                  ) : row.key === 'price' && row.has_diff && !(row.winner_device_ids || []).length ? (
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
                                />
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}
          </DataState>
        )}
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}
