import React, { useEffect, useState } from 'react';
import { Check, Share2, X } from 'lucide-react';
import { useCompare } from '../../lib/useCompare';
import { apiPost, compareHref, formatPrice } from '../../lib/api';

const SPEC_GROUPS = [
  {
    name: 'Hardware Scores (/100)',
    rows: [
      { key: 'overall_score', label: 'Overall Rating', path: 'scores.overall_score', higherIsBetter: true },
      { key: 'performance_score', label: 'Performance', path: 'scores.performance_score', higherIsBetter: true },
      { key: 'camera_score', label: 'Camera Quality', path: 'scores.camera_score', higherIsBetter: true },
      { key: 'battery_score', label: 'Battery Endurance', path: 'scores.battery_score', higherIsBetter: true },
      { key: 'display_score', label: 'Display Panel', path: 'scores.display_score', higherIsBetter: true },
      { key: 'value_score', label: 'Value for Money', path: 'scores.value_score', higherIsBetter: true },
    ],
  },
  {
    name: 'Processor & Silicon',
    rows: [
      { key: 'processor_name', label: 'Chipset', path: 'specs.processor_name' },
      { key: 'antutu_score', label: 'AnTuTu Benchmark', path: 'specs.antutu_score', higherIsBetter: true, format: (v) => v ? Number(v).toLocaleString('en-IN') : '—' },
      { key: 'geekbench_multi', label: 'Geekbench Multi', path: 'specs.geekbench_multi', higherIsBetter: true, format: (v) => v ? Number(v).toLocaleString('en-IN') : '—' },
      { key: 'ram_gb', label: 'RAM', path: 'specs.ram_gb', higherIsBetter: true, format: (v) => v ? `${v} GB` : '—' },
      { key: 'storage_gb', label: 'Base Storage', path: 'specs.storage_gb', higherIsBetter: true, format: (v) => v ? `${v} GB` : '—' },
      { key: 'storage_type', label: 'Storage Standard', path: 'specs.storage_type' },
    ],
  },
  {
    name: 'Display & Visuals',
    rows: [
      { key: 'display_size_inch', label: 'Screen Size', path: 'specs.display_size_inch', format: (v) => v ? `${v}"` : '—' },
      { key: 'display_type', label: 'Panel Type', path: 'specs.display_type' },
      { key: 'display_resolution', label: 'Resolution', path: 'specs.display_resolution' },
      { key: 'refresh_rate_hz', label: 'Refresh Rate', path: 'specs.refresh_rate_hz', higherIsBetter: true, format: (v) => v ? `${v} Hz` : '—' },
      { key: 'peak_brightness_nit', label: 'Peak Brightness', path: 'specs.peak_brightness_nit', higherIsBetter: true, format: (v) => v ? `${v} nits` : '—' },
      { key: 'protection', label: 'Glass Protection', path: 'specs.protection' },
    ],
  },
  {
    name: 'Camera System',
    rows: [
      { key: 'camera_primary_mp', label: 'Primary Sensor', path: 'specs.camera_primary_mp', higherIsBetter: true, format: (v) => v ? `${v} MP` : '—' },
      { key: 'camera_ultra_mp', label: 'Ultrawide', path: 'specs.camera_ultra_mp', format: (v) => v ? `${v} MP` : 'None' },
      { key: 'camera_tele_mp', label: 'Telephoto', path: 'specs.camera_tele_mp', format: (v) => v ? `${v} MP` : 'None' },
      { key: 'camera_front_mp', label: 'Front Camera', path: 'specs.camera_front_mp', format: (v) => v ? `${v} MP` : '—' },
      { key: 'video_max_res', label: 'Max Video Quality', path: 'specs.video_max_res' },
    ],
  },
  {
    name: 'Battery & Fast Charging',
    rows: [
      { key: 'battery_mah', label: 'Battery Capacity', path: 'specs.battery_mah', higherIsBetter: true, format: (v) => v ? `${v} mAh` : '—' },
      { key: 'charging_watt', label: 'Wired Fast Charge', path: 'specs.charging_watt', higherIsBetter: true, format: (v) => v ? `${v} W` : '—' },
      { key: 'wireless_watt', label: 'Wireless Charging', path: 'specs.wireless_watt', format: (v) => v ? `${v} W` : 'No' },
    ],
  },
  {
    name: 'Build, OS & Ingress',
    rows: [
      { key: 'ip_rating', label: 'IP Resistance', path: 'specs.ip_rating' },
      { key: 'weight_grams', label: 'Chassis Weight', path: 'specs.weight_grams', higherIsBetter: false, format: (v) => v ? `${v} g` : '—' },
      { key: 'five_g', label: '5G Connectivity', path: 'specs.five_g', format: (v) => v ? 'Yes (Multi-band)' : 'No' },
      { key: 'os', label: 'Operating System', path: 'specs.os' },
      { key: 'guaranteed_updates', label: 'OS Commitments', path: 'specs.guaranteed_updates', higherIsBetter: true, format: (v) => v ? `${v} years` : '—' },
    ],
  },
];

function getNestedValue(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => acc?.[part], obj);
}

export default function ComparisonModal() {
  const { pinned, unpinDevice, isCompareModalOpen, closeCompareModal } = useCompare();
  const [highlightDiffs, setHighlightDiffs] = useState(false);
  const [priority, setPriority] = useState('all-rounder');
  const [sharing, setSharing] = useState(false);
  const [serverResult, setServerResult] = useState(null);
  const [shareError, setShareError] = useState(null);

  useEffect(() => {
    setServerResult(null);
    setShareError(null);
  }, [pinned, priority]);

  const saveAndShare = async () => {
    if (pinned.length < 2) return;
    setSharing(true);
    setShareError(null);
    try {
      const result = await apiPost('/compare', {
        devices: pinned.map((d) => d.id || d.slug),
        priority,
        save_session: true,
      });
      setServerResult(result);
    } catch (err) {
      setShareError(err.message || 'Could not score comparison.');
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

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-xl animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Side-by-side device comparison"
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] bg-[#060607] border border-white/15 rounded-none shadow-2xl flex flex-col overflow-hidden">
        {/* Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10 bg-[#08080a]">
          <div>
            <h2 className="text-lg font-normal tracking-[0.04em] text-[#f4f1ea] flex items-center gap-2">
              <span>Head-to-Head Comparison</span>
            </h2>
            <p className="text-xs text-white/50 mt-0.5">
              Side-by-side specification matrix with benchmark winner markers
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label="Scoring priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-none bg-[#0b0b0e] text-[#f4f1ea] border border-white/15"
            >
              <option value="all-rounder" className="bg-[#0b0b0e] text-[#f4f1ea]">All-rounder</option>
              <option value="gaming" className="bg-[#0b0b0e] text-[#f4f1ea]">Gaming</option>
              <option value="camera" className="bg-[#0b0b0e] text-[#f4f1ea]">Camera</option>
              <option value="battery" className="bg-[#0b0b0e] text-[#f4f1ea]">Battery</option>
              <option value="value" className="bg-[#0b0b0e] text-[#f4f1ea]">Value</option>
            </select>
            <button
              type="button"
              onClick={saveAndShare}
              disabled={sharing || pinned.length < 2}
              className="text-xs px-3 py-1.5 rounded-none border border-[#c9a96e] bg-[#c9a96e] text-[#080808] hover:bg-[#d4ba85] transition-colors duration-200 disabled:opacity-45 font-medium tracking-[0.12em] uppercase"
            >
              <Share2 size={13} className="inline-block mr-1.5" />
              {sharing ? 'Scoring…' : 'Score & Share'}
            </button>
            <button
              onClick={() => setHighlightDiffs(!highlightDiffs)}
              className={`text-xs px-3 py-1.5 rounded-none border transition-colors duration-200 tracking-[0.1em] uppercase ${
                highlightDiffs
                  ? 'bg-[#c9a96e] text-[#080808] border-[#c9a96e] font-medium'
                  : 'bg-[#c9a96e]/15 text-[#f4f1ea] border-[#c9a96e]/40 hover:bg-[#c9a96e] hover:text-[#080808]'
              }`}
            >
              {highlightDiffs ? (
                <>
                  <Check size={13} className="inline-block mr-1.5" /> Differences Highlighted
                </>
              ) : (
                'Highlight Differences'
              )}
            </button>
            <button
              onClick={closeCompareModal}
              className="w-8 h-8 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 text-white flex items-center justify-center transition-colors"
              aria-label="Close comparison view"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Server-scored verdict banner */}
        {serverResult || shareError ? (
          <div className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b0b0e] flex items-center justify-between gap-4 flex-wrap text-xs">
            {shareError ? (
              <span className="text-red-400">{shareError}</span>
            ) : (
              <>
                <span className="text-white/90">{serverResult.verdict}</span>
                {serverResult.session_id ? (
                  <a
                    href={compareHref(serverResult.session_id)}
                    onClick={closeCompareModal}
                    className="px-3 py-1 rounded-none bg-[#c9a96e] text-[#080808] font-medium uppercase tracking-[0.12em] hover:bg-[#d4ba85] transition-colors duration-200"
                  >
                    Open shareable scoreboard →
                  </a>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {/* Scrollable table */}
        <div className="overflow-auto flex-1 p-4 sm:p-6">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="p-4 w-1/4 min-w-[140px] text-xs uppercase tracking-[0.18em] text-white/45 sticky top-0 bg-[#060607] z-10 font-normal">
                  Specification
                </th>
                {pinned.map((device) => (
                  <th
                    key={device.id || device.slug}
                    className="p-4 w-1/4 min-w-[170px] text-center sticky top-0 bg-[#060607] z-10"
                  >
                    <div className="flex flex-col items-center gap-2">
                      {device.image_url && (
                        <img
                          src={device.image_url}
                          alt={device.name}
                          className="w-20 h-20 object-contain rounded-none"
                          loading="lazy"
                        />
                      )}
                      <p className="font-normal text-[#f4f1ea] text-sm line-clamp-1">
                        {device.name}
                      </p>
                      <p className="text-xs font-normal text-[#c9a96e]">
                        {formatPrice(device.price)}
                      </p>
                      <button
                        onClick={() => unpinDevice(device.id || device.slug)}
                        className="text-[11px] uppercase tracking-[0.14em] text-white/45 hover:text-red-400 underline transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SPEC_GROUPS.map((group) => (
                <React.Fragment key={group.name}>
                  {/* Group header row */}
                  <tr className="bg-white/[0.03] border-t border-b border-white/10">
                    <td
                      colSpan={pinned.length + 1}
                      className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-white/60"
                    >
                      {group.name}
                    </td>
                  </tr>

                  {/* Spec rows */}
                  {group.rows.map((row) => {
                    const values = pinned.map((d) => getNestedValue(d, row.path));
                    const uniqueValues = new Set(values.map((v) => JSON.stringify(v)));
                    const hasDiff = uniqueValues.size > 1;

                    // Numeric winner calculation
                    let maxVal = null;
                    let minVal = null;
                    if (row.higherIsBetter !== undefined) {
                      const numericValues = values
                        .map((v) => Number(v))
                        .filter((v) => Number.isFinite(v) && v > 0);
                      if (numericValues.length > 0) {
                        maxVal = Math.max(...numericValues);
                        minVal = Math.min(...numericValues);
                      }
                    }

                    return (
                      <tr
                        key={row.key}
                        className={`border-b border-white/5 transition-colors ${
                          highlightDiffs && hasDiff
                            ? 'bg-[#c9a96e]/[0.07]'
                            : highlightDiffs
                            ? 'opacity-40'
                            : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="p-3 text-xs text-white/70 font-medium">
                          {row.label}
                        </td>
                        {pinned.map((device, idx) => {
                          const rawVal = values[idx];
                          const formatted = row.format ? row.format(rawVal) : rawVal ?? '—';
                          const isWinner =
                            row.higherIsBetter === true &&
                            Number(rawVal) === maxVal &&
                            maxVal !== minVal;
                          const isLowest =
                            row.higherIsBetter === false &&
                            Number(rawVal) === minVal &&
                            maxVal !== minVal;

                          return (
                            <td
                              key={device.id || device.slug}
                              className="p-3 text-center text-xs text-white/90"
                            >
                              <div className="flex flex-col items-center gap-1">
                                <span className={isWinner ? 'font-medium text-[#c9a96e]' : ''}>
                                  {formatted}
                                </span>
                                {(isWinner || isLowest) && (
                                  <span className="text-[9px] uppercase font-medium tracking-[0.16em] px-1.5 py-0.5 rounded-none bg-[#c9a96e]/12 text-[#c9a96e] border border-[#c9a96e]/35">
                                    Best
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
