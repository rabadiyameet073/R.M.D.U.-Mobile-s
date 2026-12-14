import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Check, EyeOff, Share2, Sparkles, Star, X } from 'lucide-react';

import CompareCell from './CompareCell';
import ShareLinkBar from './ShareLinkBar';
import { useCompare } from '../../lib/useCompare';
import { apiPost, compareHref, copyTextReliably, formatPrice } from '../../lib/api';
import { navigate } from '../../lib/router';
import { evaluateComparisonRow, SPEC_GROUPS, summarizeDeviceLeads } from '../../lib/compareUtils';

export default function ComparisonModal() {
  const { pinned, unpinDevice, isCompareModalOpen, closeCompareModal } = useCompare();
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [highlightWinners, setHighlightWinners] = useState(true);
  const [priority, setPriority] = useState('all-rounder');
  const [baselineKey, setBaselineKey] = useState('');
  const [sharing, setSharing] = useState(false);
  const [scoreCopied, setScoreCopied] = useState(false);
  const [serverResult, setServerResult] = useState(null);
  const [shareError, setShareError] = useState(null);

  useEffect(() => {
    setServerResult(null);
    setShareError(null);
    setScoreCopied(false);
  }, [pinned, priority]);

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

  const baselineActive = Boolean(
    baselineKey && pinned.some((d) => d.id === baselineKey || d.slug === baselineKey),
  );

  const scoreAndOpen = async () => {
    if (pinned.length < 2) return;
    setSharing(true);
    setShareError(null);
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${shareHref}` : shareHref;
    const copiedOk = await copyTextReliably(fullUrl);
    setScoreCopied(Boolean(copiedOk));
    try {
      const result = await apiPost('/compare', {
        devices: pinned.map((d) => d.slug || d.id),
        priority,
        save_session: false,
      });
      setServerResult(result);
    } catch (err) {
      setShareError(err.message || 'Could not compute weighted score.');
    } finally {
      setSharing(false);
    }
  };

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

  if (!isCompareModalOpen) return null;

  const modalNode = (
    <div
      className="tw-overlay fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-xl animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Side-by-side device comparison"
    >
      <div className="compare-modal-sheet relative w-full max-w-6xl max-h-[92vh] bg-[#141415] border border-white/15 rounded-none shadow-2xl flex flex-col overflow-hidden">
        {/* Header bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10 bg-[#141415]">
          <div>
            <h2 className="text-2xl font-light tracking-[0.02em] text-[#f4f1ea]">
              Compare side by side
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              {differencesOnly
                ? `Showing ${diffCount} differing specs · ${sameCount} identical hidden`
                : `${diffCount} differences · ${sameCount} matching across ${pinned.length} devices`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label="Scoring priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="min-h-[44px] sm:min-h-[38px] px-3 text-sm rounded-none bg-transparent [color-scheme:dark] text-[#f4f1ea] border border-white/40"
            >
              <option value="all-rounder" className="bg-[#0b0b0e] text-[#f4f1ea]">All-rounder</option>
              <option value="gaming" className="bg-[#0b0b0e] text-[#f4f1ea]">Gaming</option>
              <option value="camera" className="bg-[#0b0b0e] text-[#f4f1ea]">Camera</option>
              <option value="battery" className="bg-[#0b0b0e] text-[#f4f1ea]">Battery</option>
              <option value="value" className="bg-[#0b0b0e] text-[#f4f1ea]">Value</option>
            </select>

            {pinned.length >= 2 ? (
              <select
                aria-label="Compare upgrades against reference phone"
                value={baselineKey}
                onChange={(e) => setBaselineKey(e.target.value)}
                className="min-h-[44px] sm:min-h-[38px] px-3 text-sm rounded-none bg-transparent [color-scheme:dark] text-[#f4f1ea] border border-white/40 max-w-[230px]"
              >
                <option value="" className="bg-[#0b0b0e] text-[#f4f1ea]">Mode: Best vs Lowest</option>
                {pinned.map((d) => {
                  const key = d.slug || d.id;
                  return (
                    <option key={key} value={key} className="bg-[#0b0b0e] text-[#f4f1ea]">
                      Upgrades vs {d.name}
                    </option>
                  );
                })}
              </select>
            ) : null}

            <button
              type="button"
              onClick={scoreAndOpen}
              disabled={sharing || pinned.length < 2}
              className="[font-family:var(--ff-classic)] min-h-[44px] sm:min-h-[38px] text-xs px-3 py-1.5 rounded-none border border-[#c9a96e] bg-[#c9a96e] text-[#080808] hover:bg-[#d4ba85] transition-colors duration-200 disabled:opacity-45 font-medium tracking-[0.12em] uppercase inline-flex items-center"
            >
              <Share2 size={13} color="currentColor" className="inline-block mr-1.5" aria-hidden="true" />
              {sharing ? 'Scoring…' : 'Score & Share'}
            </button>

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
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors"
              aria-label="Close comparison view"
            >
              <X size={16} color="currentColor" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Always-visible query-parameter Share Link bar */}
        {pinned.length >= 2 ? (
          <div className="px-4 sm:px-6 py-2.5 border-b border-white/10 bg-[#0d0d10]">
            <ShareLinkBar
              pathOrUrl={shareHref}
              openHref={shareHref}
              title={compareTitle}
              onBeforeNavigate={closeCompareModal}
            />
          </div>
        ) : null}

        {/* Server-scored verdict banner */}
        {serverResult || shareError ? (
          <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b0b0e] flex items-center justify-between gap-4 flex-wrap text-base">
            {shareError ? (
              <span className="text-red-400">{shareError}</span>
            ) : (
              <>
                <span className="text-white/90">
                  {serverResult.verdict}
                  {scoreCopied ? ' · Link copied to clipboard.' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeCompareModal();
                    navigate(shareHref);
                  }}
                  className="[font-family:var(--ff-classic)] px-3 py-1.5 rounded-none bg-[#c9a96e] text-[#080808] text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#d4ba85] transition-colors duration-200 cursor-pointer"
                >
                  Open shareable scoreboard →
                </button>
              </>
            )}
          </div>
        ) : null}

        {/* Scrollable table */}
        <div className="overflow-auto flex-1 p-4 sm:p-6">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="p-4 w-1/4 min-w-[140px] text-base text-white/60 sticky top-0 left-0 bg-[#141415] z-20 font-normal">
                  Specification
                </th>
                {pinned.map((device) => {
                  const id = device.id || device.slug;
                  const slugOrId = device.slug || device.id;
                  const summary = deviceSummary[id] || { leads: 0, ties: 0, lags: 0, isBaseline: false };
                  const isBase = summary.isBaseline;
                  return (
                    <th
                      key={id}
                      className="p-4 w-1/4 min-w-[180px] text-center sticky top-0 bg-[#141415] z-10 align-top"
                    >
                      <div className="flex flex-col items-center gap-2">
                        {device.image_url && (
                          <span style={{ background: 'var(--stage)' }}>
                            <img
                              src={device.image_url}
                              alt={device.name}
                              className="w-32 h-32 object-contain mix-blend-multiply p-2"
                              loading="lazy"
                            />
                          </span>
                        )}
                        <p className="font-normal text-[#f4f1ea] text-base line-clamp-1">
                          {device.name}
                        </p>
                        <p className="text-base font-normal text-[#c9a96e]">
                          {formatPrice(device.price, device.currency)}
                        </p>

                        {pinned.length >= 2 ? (
                          <div className="compare-summary-pills">
                            {isBase ? (
                              <span className="compare-summary-base">
                                <Star size={10} color="currentColor" aria-hidden="true" />
                                Reference Base
                              </span>
                            ) : baselineActive ? (
                              <>
                                {summary.leads > 0 ? (
                                  <span className="compare-summary-lead">
                                    {summary.leads} {summary.leads === 1 ? 'Upgrade' : 'Upgrades'}
                                  </span>
                                ) : null}
                                {summary.lags > 0 ? (
                                  <span className="compare-summary-lag">
                                    {summary.lags} {summary.lags === 1 ? 'Downgrade' : 'Downgrades'}
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              <>
                                {summary.leads > 0 ? (
                                  <span className="compare-summary-lead">
                                    <Award size={11} color="currentColor" aria-hidden="true" />
                                    {summary.leads} {summary.leads === 1 ? 'Lead' : 'Leads'}
                                  </span>
                                ) : null}
                                {summary.ties > 0 ? (
                                  <span className="compare-summary-tie">{summary.ties} Tied</span>
                                ) : null}
                              </>
                            )}
                          </div>
                        ) : null}

                        <div className="flex items-center gap-3">
                          {pinned.length >= 2 ? (
                            <button
                              type="button"
                              aria-pressed={isBase}
                              onClick={() => setBaselineKey(isBase ? '' : slugOrId)}
                              className={`compare-base-btn ${isBase ? 'is-active' : ''}`}
                            >
                              {isBase ? 'Base ✓' : 'Set Base'}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => unpinDevice(id)}
                            className="min-h-[44px] sm:min-h-[32px] px-2 text-xs font-normal text-white/60 hover:text-white underline underline-offset-4 transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {differencesOnly && diffCount === 0 ? (
                <tr>
                  <td colSpan={pinned.length + 1} className="p-8 text-center text-white/65 text-base">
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
                    <tr className="bg-white/[0.03] border-t border-b border-white/10">
                      <td
                        colSpan={pinned.length + 1}
                        className="px-3 py-3 text-base font-medium text-white"
                      >
                        {group.name}
                      </td>
                    </tr>

                    {visibleRows.map((row) => (
                      <tr
                        key={row.key}
                        className={`border-b border-white/5 transition-colors hover:bg-white/[0.02] ${
                          !row.hasDiff ? 'compare-row--equal' : ''
                        }`}
                      >
                        <td className="p-3 text-base text-white/75 sticky left-0 z-[5] bg-[#141415]">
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
                            className="p-3 text-center text-base"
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
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
