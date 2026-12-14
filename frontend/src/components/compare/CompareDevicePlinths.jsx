/**
 * CompareDevicePlinths — shared gallery-grade device plinth row used above
 * the comparison matrix in both `ComparisonModal` and `ComparePage`.
 *
 * Designed as a non-sticky band above the table so photos, prices, scores,
 * and action buttons scroll cleanly out of the way while the 48px name-only
 * `<thead>` locks at the top of the viewport.
 */

import React from 'react';
import { Award, Star, X } from 'lucide-react';

import { deviceHref, formatPrice } from '../../lib/api';

export default function CompareDevicePlinths({
  devices = [],
  summaryMap = {},
  scoreMap = {},
  winnerDeviceId = null,
  priority = 'all-rounder',
  baselineActive = false,
  onToggleBase,
  onRemove = null,
  linkToDevice = false,
  leadingLabel = 'Specification',
}) {
  if (!devices.length) return null;

  return (
    <div
      className="compare-plinths"
      style={{ '--compare-cols': devices.length }}
      role="region"
      aria-label="Compared devices overview"
    >
      <div className="compare-plinth-spacer" aria-hidden="true">
        <span className="compare-plinth-spacer-eyebrow">Compared Models</span>
        <span className="compare-plinth-spacer-title">{leadingLabel}</span>
      </div>

      {devices.map((device) => {
        const id = device.id || device.slug;
        const slugOrId = device.slug || device.id;
        const leads = summaryMap[id] || { leads: 0, ties: 0, lags: 0, isBaseline: false };
        const scoreEntry = scoreMap[device.id] || scoreMap[id] || null;
        const isBase = Boolean(leads.isBaseline);
        const isWinner = Boolean(
          winnerDeviceId === device.id || scoreEntry?.is_winner,
        );

        return (
          <article
            key={id}
            className={`compare-plinth-card ${isWinner ? 'is-winner' : ''} ${
              isBase ? 'is-baseline' : ''
            }`.trim()}
          >
            <div className="compare-plinth-top">
              {isBase ? (
                <span className="compare-plinth-crown is-base">
                  <Star size={11} color="currentColor" aria-hidden="true" />
                  <span>Reference Base</span>
                </span>
              ) : isWinner ? (
                <span className="compare-plinth-crown">
                  <Award size={11} color="currentColor" aria-hidden="true" />
                  <span>Top pick · {priority}</span>
                </span>
              ) : (
                <span className="compare-plinth-crown is-ghost" aria-hidden="true" />
              )}

              {onRemove ? (
                <button
                  type="button"
                  onClick={() => onRemove(id)}
                  className="compare-plinth-remove"
                  aria-label={`Remove ${device.name} from comparison`}
                  title={`Remove ${device.name}`}
                >
                  <X size={13} color="currentColor" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {device.image_url ? (
              <div className="compare-plinth-media">
                <img
                  src={device.image_url}
                  alt={device.name}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            ) : null}

            <div className="compare-plinth-info">
              {linkToDevice ? (
                <a href={deviceHref(device)} className="compare-plinth-name compare-plinth-name--link">
                  {device.name}
                </a>
              ) : (
                <p className="compare-plinth-name">{device.name}</p>
              )}

              <div className="compare-plinth-meta">
                <span className="compare-plinth-price">
                  {formatPrice(device.price, device.currency)}
                </span>
                {scoreEntry?.weighted_score != null ? (
                  <span className="compare-plinth-score">
                    {Number(scoreEntry.weighted_score).toFixed(1)}
                    <small>/100</small>
                  </span>
                ) : null}
              </div>

              {devices.length >= 2 ? (
                <div className="compare-summary-pills">
                  {isBase ? (
                    <span className="compare-summary-base">
                      <Star size={10} color="currentColor" aria-hidden="true" />
                      Anchor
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
                        <span className="compare-summary-lead">
                          <Award size={10} color="currentColor" aria-hidden="true" />
                          {leads.leads} {leads.leads === 1 ? 'Lead' : 'Leads'}
                        </span>
                      ) : null}
                      {leads.ties > 0 ? (
                        <span className="compare-summary-tie">{leads.ties} Tied</span>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}

              {devices.length >= 2 && onToggleBase ? (
                <div className="compare-plinth-actions">
                  <button
                    type="button"
                    aria-pressed={isBase}
                    onClick={() => onToggleBase(isBase ? '' : slugOrId)}
                    className={`compare-base-btn ${isBase ? 'is-active' : ''}`}
                  >
                    {isBase ? 'Base ✓' : 'Set Base'}
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
