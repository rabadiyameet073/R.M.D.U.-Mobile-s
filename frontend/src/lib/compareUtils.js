/**
 * Shared smartphone comparison evaluator and specification taxonomy.
 *
 * Powers both `ComparisonModal` (client-pinned tray popup) and `ComparePage`
 * (dedicated `/compare?devices=...&priority=...` route):
 * - Standard mode: solo `leading` (▲ Best), multi-way `tied` (= Tied),
 *   weakest `trailing` (▼ Lowest with gap deficit), `equal` (= Same), `missing` (`—`).
 * - Baseline Upgrade/Downgrade mode: anchors any chosen phone as Reference Base
 *   and classifies every other phone's parameter row as `▲ Upgrade` (+margin),
 *   `▼ Downgrade` (-deficit), or `= Same`.
 * - Mixed-currency prices (`INR` vs `USD`) stay comparable visually without
 *   declaring invalid raw numeric winners across currencies.
 */

import { formatPrice } from './api';

const formatNum = (val, suffix = '') =>
  val === null || val === undefined || val === '' ? '—' : `${Number(val).toLocaleString('en-IN')}${suffix}`;

const formatOptionalCount = (val, suffix, zeroLabel = 'No') => {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return zeroLabel;
  return `${num}${suffix}`;
};

export const SPEC_GROUPS = [
  {
    name: 'Hardware Scores (/100)',
    rows: [
      { key: 'overall_score', label: 'Overall Rating', path: 'scores.overall_score', higherIsBetter: true, unit: ' pts' },
      { key: 'performance_score', label: 'Performance', path: 'scores.performance_score', higherIsBetter: true, unit: ' pts' },
      { key: 'camera_score', label: 'Camera Quality', path: 'scores.camera_score', higherIsBetter: true, unit: ' pts' },
      { key: 'battery_score', label: 'Battery Endurance', path: 'scores.battery_score', higherIsBetter: true, unit: ' pts' },
      { key: 'display_score', label: 'Display Panel', path: 'scores.display_score', higherIsBetter: true, unit: ' pts' },
      { key: 'value_score', label: 'Value for Money', path: 'scores.value_score', higherIsBetter: true, unit: ' pts' },
    ],
  },
  {
    name: 'Processor & Silicon',
    rows: [
      { key: 'processor_name', label: 'Chipset', path: 'specs.processor_name' },
      { key: 'antutu_score', label: 'AnTuTu Benchmark', path: 'specs.antutu_score', higherIsBetter: true, format: (v) => formatNum(v) },
      { key: 'geekbench_multi', label: 'Geekbench Multi', path: 'specs.geekbench_multi', higherIsBetter: true, format: (v) => formatNum(v) },
      { key: 'ram_gb', label: 'RAM', path: 'specs.ram_gb', higherIsBetter: true, unit: ' GB', format: (v) => (v ? `${v} GB` : '—') },
      { key: 'storage_gb', label: 'Base Storage', path: 'specs.storage_gb', higherIsBetter: true, unit: ' GB', format: (v) => (v ? `${v} GB` : '—') },
      { key: 'storage_type', label: 'Storage Standard', path: 'specs.storage_type' },
    ],
  },
  {
    name: 'Display & Visuals',
    rows: [
      { key: 'display_size_inch', label: 'Screen Size', path: 'specs.display_size_inch', format: (v) => (v ? `${v}"` : '—') },
      { key: 'display_type', label: 'Panel Type', path: 'specs.display_type' },
      { key: 'display_resolution', label: 'Resolution', path: 'specs.display_resolution' },
      { key: 'refresh_rate_hz', label: 'Refresh Rate', path: 'specs.refresh_rate_hz', higherIsBetter: true, unit: ' Hz', format: (v) => (v ? `${v} Hz` : '—') },
      { key: 'peak_brightness_nit', label: 'Peak Brightness', path: 'specs.peak_brightness_nit', higherIsBetter: true, unit: ' nits', format: (v) => formatNum(v, ' nits') },
      { key: 'protection', label: 'Glass Protection', path: 'specs.protection' },
    ],
  },
  {
    name: 'Camera System',
    rows: [
      { key: 'camera_primary_mp', label: 'Primary Sensor', path: 'specs.camera_primary_mp', higherIsBetter: true, unit: ' MP', format: (v) => (v ? `${v} MP` : '—') },
      { key: 'camera_ultra_mp', label: 'Ultrawide', path: 'specs.camera_ultra_mp', higherIsBetter: true, allowZero: true, unit: ' MP', format: (v) => formatOptionalCount(v, ' MP', 'None') },
      { key: 'camera_tele_mp', label: 'Telephoto', path: 'specs.camera_tele_mp', higherIsBetter: true, allowZero: true, unit: ' MP', format: (v) => formatOptionalCount(v, ' MP', 'None') },
      { key: 'camera_front_mp', label: 'Front Camera', path: 'specs.camera_front_mp', higherIsBetter: true, unit: ' MP', format: (v) => (v ? `${v} MP` : '—') },
      { key: 'video_max_res', label: 'Max Video Quality', path: 'specs.video_max_res' },
    ],
  },
  {
    name: 'Battery & Fast Charging',
    rows: [
      { key: 'battery_mah', label: 'Battery Capacity', path: 'specs.battery_mah', higherIsBetter: true, unit: ' mAh', format: (v) => formatNum(v, ' mAh') },
      { key: 'charging_watt', label: 'Wired Fast Charge', path: 'specs.charging_watt', higherIsBetter: true, unit: ' W', format: (v) => (v ? `${v} W` : '—') },
      { key: 'wireless_watt', label: 'Wireless Charging', path: 'specs.wireless_watt', higherIsBetter: true, allowZero: true, unit: ' W', format: (v) => formatOptionalCount(v, ' W', 'No') },
    ],
  },
  {
    name: 'Build, OS & Price',
    rows: [
      { key: 'price', label: 'Price', path: 'price', higherIsBetter: false, isPrice: true, format: (v, d) => (v != null ? formatPrice(v, d?.currency) : '—') },
      { key: 'ip_rating', label: 'IP Resistance', path: 'specs.ip_rating' },
      { key: 'weight_grams', label: 'Chassis Weight', path: 'specs.weight_grams', higherIsBetter: false, unit: ' g', format: (v) => formatNum(v, ' g') },
      { key: 'five_g', label: '5G Connectivity', path: 'specs.five_g', higherIsBetter: true, isBoolean: true, format: (v) => (v === null || v === undefined ? '—' : v ? 'Yes' : 'No') },
      { key: 'nfc', label: 'NFC / Tap-to-Pay', path: 'specs.nfc', higherIsBetter: true, isBoolean: true, format: (v) => (v === null || v === undefined ? '—' : v ? 'Yes' : 'No') },
      { key: 'os', label: 'Operating System', path: 'specs.os' },
      { key: 'guaranteed_updates', label: 'OS Commitments', path: 'specs.guaranteed_updates', higherIsBetter: true, unit: ' yrs', format: (v) => (v ? `${v} years` : '—') },
    ],
  },
];

export const SERVER_UNIT_BY_KEY = Object.fromEntries(
  SPEC_GROUPS.flatMap((group) => group.rows.map((r) => [r.key, r])),
);

export function getNestedValue(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => acc?.[part], obj);
}

function formatSignedDelta(signedVal, { isPrice = false, unit = '', isBoolean = false }, currency = 'INR') {
  if (isBoolean) return null;
  if (!Number.isFinite(signedVal) || signedVal === 0) return null;
  const prefix = signedVal > 0 ? '+' : '-';
  const magnitude = Math.abs(signedVal);
  if (isPrice) {
    return `${prefix}${formatPrice(magnitude, currency)}`;
  }
  const rounded =
    magnitude >= 100 || Number.isInteger(magnitude)
      ? Math.round(magnitude).toLocaleString('en-IN')
      : Number(magnitude.toFixed(2)).toString();
  return `${prefix}${rounded}${unit || ''}`;
}

function extractNumeric(raw, { isBoolean = false, allowZero = false } = {}) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'boolean') return isBoolean ? (raw ? 1 : 0) : null;
  if (isBoolean) return raw ? 1 : 0;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  if (num > 0 || allowZero) return num;
  return null;
}

function computeBaselineCells(cells, meta, baselineIdx, devices) {
  const baseCell = cells[baselineIdx];
  const baseVal = extractNumeric(baseCell.raw, meta);
  const higher = meta.higherIsBetter;
  const isPrice = meta.key === 'price' || meta.isPrice;

  let mixedCurrency = false;
  let comparableCurrency = 'INR';
  if (isPrice) {
    const currencies = new Set(
      devices
        .filter((_, idx) => cells[idx]?.present)
        .map((d) => String(d.currency || 'INR').toUpperCase()),
    );
    if (currencies.size > 1) mixedCurrency = true;
    else comparableCurrency = Array.from(currencies)[0] || 'INR';
  }

  return cells.map((cell, idx) => {
    if (idx === baselineIdx) {
      return {
        ...cell,
        status: cell.present ? 'baseline' : 'missing',
        deltaDisplay: null,
      };
    }
    if (!cell.present) {
      return { ...cell, status: 'missing', deltaDisplay: null };
    }
    if (cell.display === baseCell.display) {
      return { ...cell, status: 'equal', deltaDisplay: null };
    }
    if (higher === undefined || mixedCurrency) {
      return { ...cell, status: 'neutral', deltaDisplay: null };
    }

    const candVal = extractNumeric(cell.raw, meta);
    if (candVal === null || baseVal === null) {
      return { ...cell, status: 'neutral', deltaDisplay: null };
    }

    const improved = higher ? candVal > baseVal : candVal < baseVal;
    const downgraded = higher ? candVal < baseVal : candVal > baseVal;
    const deltaDisplay = meta.isBoolean
      ? improved
        ? 'Supported'
        : 'Missing'
      : formatSignedDelta(candVal - baseVal, meta, comparableCurrency);

    return {
      ...cell,
      status: improved ? 'leading' : downgraded ? 'trailing' : 'equal',
      deltaDisplay,
    };
  });
}

function findDeviceIndex(devices = [], baselineKey = '') {
  if (!baselineKey) return -1;
  const needle = String(baselineKey).trim().toLowerCase();
  return devices.findIndex(
    (d) =>
      String(d?.id || '').toLowerCase() === needle ||
      String(d?.slug || '').toLowerCase() === needle,
  );
}

export function evaluateComparisonRow(row, devices = [], baselineKey = '') {
  const rawValues = devices.map((d) => getNestedValue(d, row.path));
  const formattedValues = rawValues.map((val, idx) =>
    row.format ? row.format(val, devices[idx]) : val !== null && val !== undefined && val !== '' ? String(val) : '—',
  );
  const hasDiff = new Set(formattedValues).size > 1;

  let cells = devices.map((device, idx) => {
    const raw = rawValues[idx];
    const present = raw !== null && raw !== undefined && raw !== '';
    return {
      deviceId: device.id || device.slug,
      raw,
      display: formattedValues[idx],
      present,
      status: present ? 'neutral' : 'missing',
      deltaDisplay: null,
      ratio: null,
    };
  });

  if (!hasDiff) {
    cells = cells.map((cell, idx) => ({
      ...cell,
      status: cell.present ? (idx === findDeviceIndex(devices, baselineKey) ? 'baseline' : 'equal') : 'missing',
    }));
    return { ...row, hasDiff: false, cells };
  }

  let mixedCurrency = false;
  let comparableCurrency = 'INR';
  if (row.isPrice) {
    const currencies = new Set(
      devices
        .filter((_, idx) => rawValues[idx] !== null && rawValues[idx] !== undefined)
        .map((d) => String(d.currency || 'INR').toUpperCase()),
    );
    if (currencies.size > 1) mixedCurrency = true;
    else comparableCurrency = Array.from(currencies)[0] || 'INR';
  }

  const numericPairs = [];
  if (row.higherIsBetter !== undefined && !mixedCurrency) {
    rawValues.forEach((raw, idx) => {
      const num = extractNumeric(raw, row);
      if (num !== null) numericPairs.push({ idx, val: num });
    });
  }

  if (numericPairs.length >= 2) {
    const nums = numericPairs.map((p) => p.val);
    const maxRaw = Math.max(...nums);
    const minRaw = Math.min(...nums);
    if (!row.isBoolean && maxRaw > 0) {
      numericPairs.forEach(({ idx, val }) => {
        if (row.higherIsBetter) {
          cells[idx].ratio = Math.max(0.08, Math.min(1, val / maxRaw));
        } else if (val > 0 && minRaw > 0) {
          cells[idx].ratio = Math.max(0.12, Math.min(1, minRaw / val));
        }
      });
    }
  }

  const baselineIdx = findDeviceIndex(devices, baselineKey);
  if (baselineIdx >= 0) {
    cells = computeBaselineCells(cells, row, baselineIdx, devices);
    return { ...row, hasDiff: true, mixedCurrency, cells };
  }

  if (row.higherIsBetter === undefined || mixedCurrency) {
    return { ...row, hasDiff: true, mixedCurrency, cells };
  }

  if (numericPairs.length >= 2) {
    const uniqueNums = new Set(numericPairs.map((p) => p.val));
    if (uniqueNums.size > 1) {
      const nums = numericPairs.map((p) => p.val);
      const maxRaw = Math.max(...nums);
      const minRaw = Math.min(...nums);
      const bestVal = row.higherIsBetter ? maxRaw : minRaw;
      const worstVal = row.higherIsBetter ? minRaw : maxRaw;

      const winnerIndices = numericPairs.filter((p) => p.val === bestVal).map((p) => p.idx);
      const loserIndices = numericPairs
        .filter((p) => p.val === worstVal && !winnerIndices.includes(p.idx))
        .map((p) => p.idx);

      const runnerUpNums = nums.filter((v) => v !== bestVal);
      const runnerUpVal = runnerUpNums.length
        ? row.higherIsBetter
          ? Math.max(...runnerUpNums)
          : Math.min(...runnerUpNums)
        : null;

      numericPairs.forEach(({ idx, val }) => {
        const cell = cells[idx];
        if (winnerIndices.includes(idx)) {
          cell.status = winnerIndices.length === 1 ? 'leading' : 'tied';
          if (cell.status === 'leading' && runnerUpVal !== null) {
            cell.deltaDisplay = formatSignedDelta(val - runnerUpVal, row, comparableCurrency);
          }
        } else if (loserIndices.includes(idx)) {
          cell.status = 'trailing';
          cell.deltaDisplay = formatSignedDelta(val - bestVal, row, comparableCurrency);
        }
      });
    }
  }

  return { ...row, hasDiff: true, mixedCurrency, cells };
}

/** Transforms a backend `ComparisonRow` dynamically when user activates Baseline comparison. */
export function evaluateServerRow(row, devices = [], baselineKey = '') {
  const baselineIdx = findDeviceIndex(devices, baselineKey);
  const specMeta = SERVER_UNIT_BY_KEY[row.key] || {};
  const meta = {
    key: row.key,
    higherIsBetter: row.higher_is_better ?? undefined,
    isPrice: row.key === 'price',
    isBoolean: specMeta.isBoolean || typeof row.values?.[0]?.value === 'boolean',
    allowZero: specMeta.allowZero || false,
    unit: specMeta.unit || (row.unit ? ` ${row.unit}` : ''),
  };
  if (meta.unit === ' /100') meta.unit = ' pts';

  const normalized = (row.values || []).map((cell) => ({
    deviceId: cell.device_id,
    raw: cell.value,
    display: cell.display,
    present: Boolean(cell.is_present),
    status: cell.status || (cell.is_winner ? 'leading' : cell.is_present === false ? 'missing' : 'neutral'),
    deltaDisplay: cell.delta_display || null,
    ratio: cell.ratio ?? null,
  }));

  if (baselineIdx < 0) return normalized;
  return computeBaselineCells(normalized, meta, baselineIdx, devices);
}

export function summarizeDeviceLeads(rows = [], devices = [], baselineKey = '') {
  const baseIdx = findDeviceIndex(devices, baselineKey);
  const counts = {};
  devices.forEach((d, idx) => {
    const id = d.id || d.slug;
    counts[id] = { leads: 0, ties: 0, lags: 0, sames: 0, isBaseline: idx === baseIdx };
  });

  rows.forEach((row) => {
    const list = row.evaluatedCells || row.cells || row.values || [];
    list.forEach((cell) => {
      const id = cell.deviceId || cell.device_id;
      if (!counts[id]) return;
      if (cell.status === 'leading') counts[id].leads += 1;
      else if (cell.status === 'tied') counts[id].ties += 1;
      else if (cell.status === 'trailing') counts[id].lags += 1;
      else if (cell.status === 'equal') counts[id].sames += 1;
    });
  });

  return counts;
}
