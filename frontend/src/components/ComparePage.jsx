/**
 * Shareable server-side comparison page — `/compare/<sessionId>`.
 *
 * Replays a stored comparison session through `GET /compare/{sessionId}?priority=...`
 * so the scoreboard and spec matrix always reflect the current database prices,
 * scores, and recommendation weights.
 */

import React, { useState } from 'react';
import { Award, Check, Copy } from 'lucide-react';

import DataState, { EmptyState } from './DataState';
import SiteNav from './SiteNav';
import HomeFooter from './home/HomeFooter';
import { deviceHref, formatPrice } from '../lib/api';
import { useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';

const PRIORITIES = [
  ['all-rounder', 'All-rounder'],
  ['gaming', 'Gaming'],
  ['camera', 'Camera'],
  ['battery', 'Battery'],
  ['value', 'Value'],
];

export default function ComparePage({ sessionId }) {
  const [priority, setPriority] = useState('all-rounder');
  const [copied, setCopied] = useState(false);

  const { data, error, loading, refetch } = useApi(
    sessionId ? `/compare/${encodeURIComponent(sessionId)}` : null,
    { params: { priority }, skip: !sessionId },
  );

  const title = data?.devices?.length
    ? data.devices.map((d) => d.name).join(' vs ')
    : 'Saved comparison';

  useDocumentHead({
    title,
    description: data?.verdict || 'Server-scored head-to-head smartphone comparison on RMDU Mobiles.',
    path: `/compare/${encodeURIComponent(sessionId || '')}`,
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* ignore clipboard refusal */
    }
  };

  const notFound = !sessionId || error?.code === 'comparison_not_found';
  const devices = data?.devices || [];
  const scoreMap = Object.fromEntries((data?.scoreboard || []).map((s) => [s.device_id, s]));

  return (
    <div className="device-page">
      <SiteNav action={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }} />

      <div className="device-wrap">
        {notFound ? (
          <EmptyState
            title="Comparison not found."
            hint="That comparison link may be invalid or no longer available."
          />
        ) : (
          <DataState
            loading={loading}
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
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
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
                    <button type="button" className="lux-btn-retail account-btn" onClick={copyLink}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Copied link' : 'Share link'}
                    </button>
                  </div>
                </header>

                <section className="compare-scoreboard">
                  {devices.map((device) => {
                    const entry = scoreMap[device.id];
                    const isWinner = data.winner_device_id === device.id || entry?.is_winner;
                    return (
                      <article key={device.id} className={`compare-score-card ${isWinner ? 'is-winner' : ''}`}>
                        {isWinner ? (
                          <span className="compare-winner-tag">
                            <Award size={12} /> Top pick for {priority}
                          </span>
                        ) : null}
                        <a href={deviceHref(device)} className="account-row-title">
                          {device.name}
                        </a>
                        <p className="account-row-meta">{formatPrice(device.price, device.currency)}</p>
                        {entry ? (
                          <p className="compare-weighted-score">
                            Weighted {Number(entry.weighted_score).toFixed(1)} / 100
                          </p>
                        ) : null}
                      </article>
                    );
                  })}
                </section>

                {data.rows?.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">Specification matrix</h2>
                    <div className="dynamic-phones-table-wrap">
                      <table className="dynamic-phones-table">
                        <thead>
                          <tr>
                            <th>Specification</th>
                            {devices.map((device) => (
                              <th key={device.id}>{device.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {data.rows.map((row) => (
                            <tr key={row.key}>
                              <td>{row.label}</td>
                              {row.values.map((cell) => (
                                <td key={cell.device_id} className={cell.is_winner ? 'tbl-score' : ''}>
                                  {cell.display}
                                  {cell.is_winner ? ' ★' : ''}
                                </td>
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
