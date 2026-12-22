/**
 * One catalog tile.
 *
 * The card prints only fields the API returns (`SiteDeviceCard`), so a device
 * inserted in SQL and a device created in the console render identically —
 * including partially filled rows, which degrade to fewer facts rather than to
 * a broken tile.
 */

import React, { useState } from 'react';
import { Check, Plus } from 'lucide-react';

import { deviceHref, formatPrice } from '../lib/api';
import { useCompare } from '../lib/useCompare';

/* Preferred spec order, with the label each chip prints. Keeps `key_specs`
 * (a free-form jsonb column) from dictating the tile's layout. */
const SPEC_CHIPS = [
  ['processor_name', (value) => String(value)],
  ['ram_gb', (value) => `${value}GB RAM`],
  ['storage_gb', (value) => `${value}GB`],
  ['battery_mah', (value) => `${value} mAh`],
  ['charging_watt', (value) => `${value}W charge`],
  ['display_size_inch', (value) => `${value}"`],
  ['refresh_rate_hz', (value) => `${value}Hz`],
  ['camera_primary_mp', (value) => `${value}MP`],
  ['five_g', (value) => (value ? '5G' : null)],
  ['ip_rating', (value) => String(value)],
];

const MAX_CHIPS = 3;

function specChips(keySpecs = {}) {
  const chips = [];
  for (const [key, label] of SPEC_CHIPS) {
    if (chips.length >= MAX_CHIPS) break;
    const raw = keySpecs[key];
    if (raw === null || raw === undefined || raw === '') continue;
    const text = label(raw);
    if (text) chips.push({ key, text });
  }
  return chips;
}

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

export default function PhoneCard({ device, rank = null, secondaryScore = null, showFeatured = true, className = '' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { isPinned, togglePin } = useCompare();
  if (!device) return null;

  const chips = specChips(device.key_specs);
  const showImage = Boolean(device.image_url) && !imageFailed;
  const score = device.overall_score ?? secondaryScore;
  const pinned = isPinned(device.id) || isPinned(device.slug);

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    togglePin(device);
  };

  return (
    <article className={`phone-card ${className}`.trim()}>
      <a className="phone-card-link" href={deviceHref(device)}>
        <div className={`phone-card-media ${showImage ? 'is-photo' : ''}`}>
          {showImage ? (
            <img
              src={device.image_url}
              alt={device.name}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="lux-card-plaque" aria-hidden="true">
              <span className="lux-card-plaque-frame" />
              <span className="phone-card-media-fallback">{initials(device.name)}</span>
              <span className="lux-card-plaque-brand">{device.brand_name || 'RMDU'}</span>
            </div>
          )}

          {rank ? <span className="phone-card-rank">#{rank}</span> : null}
          {showFeatured && device.is_featured ? <span className="phone-card-badge">Editor&rsquo;s pick</span> : null}

          <button
            type="button"
            onClick={handleCompareClick}
            className={`phone-card-compare-btn ${pinned ? 'pinned' : ''}`}
            aria-label={pinned ? `Remove ${device.name} from comparison` : `Add ${device.name} to comparison`}
            title={pinned ? 'Remove from comparison' : 'Add to compare'}
          >
            {pinned ? (
              <>
                <Check size={11} color="currentColor" className="inline-block mr-1" aria-hidden="true" /> Pinned
              </>
            ) : (
              <>
                <Plus size={11} color="currentColor" className="inline-block mr-1" aria-hidden="true" /> Compare
              </>
            )}
          </button>
        </div>

        <div className="phone-card-body">
          {device.brand_name ? <p className="phone-card-brand">{device.brand_name}</p> : null}
          <h3 className="phone-card-name">{device.name}</h3>

          {chips.length ? (
            <ul className="phone-card-specs">
              {chips.map((chip) => (
                <li key={chip.key}>{chip.text}</li>
              ))}
            </ul>
          ) : null}

          <div className="phone-card-foot">
            <span className="phone-card-price">{formatPrice(device.price, device.currency)}</span>
            {score !== null && score !== undefined ? (
              <span className="phone-card-score">
                {Number(score).toFixed(1)}
                <small>/100</small>
              </span>
            ) : null}
          </div>
        </div>
      </a>
    </article>
  );
}
