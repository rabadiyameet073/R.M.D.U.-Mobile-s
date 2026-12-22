import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import PhoneCard from '../PhoneCard';
import { deviceHref } from '../../lib/api';

export default function AdvisorPickCard({ pick }) {
  const [copied, setCopied] = useState(false);
  if (!pick || !pick.device) return null;

  const { device, role, reason, trade_off, over_budget, price_stale, shopkeeper_code } = pick;
  const isBest = role === 'best';

  const handleCopyCode = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (shopkeeper_code) {
      navigator.clipboard?.writeText(shopkeeper_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={`advisor-pick-card ${isBest ? 'is-best' : 'is-alt'}`}>
      <div className="advisor-pick-header">
        <div className="advisor-pick-badges">
          {isBest ? (
            <span className="advisor-badge advisor-badge--best">Best pick</span>
          ) : (
            <span className="advisor-badge advisor-badge--alt">Also consider</span>
          )}
          {over_budget ? (
            <span className="advisor-badge advisor-badge--over">Over your budget</span>
          ) : null}
        </div>
        {price_stale ? (
          <span className="advisor-stale-tag" title="Price may have changed, confirm in store.">
            Confirm price in store
          </span>
        ) : null}
      </div>

      <div className="advisor-pick-tile">
        <PhoneCard device={device} showFeatured={false} className="phone-card--advisor" />
      </div>

      <div className="advisor-pick-details">
        {reason ? (
          <div className="advisor-pick-prose">
            <span className="advisor-prose-label">Why it fits</span>
            <p className="advisor-prose-text">{reason}</p>
          </div>
        ) : null}

        {trade_off ? (
          <div className="advisor-pick-prose advisor-pick-prose--con">
            <span className="advisor-prose-label">Trade-off</span>
            <p className="advisor-prose-text">{trade_off}</p>
          </div>
        ) : null}

        <div className="advisor-pick-actions">
          <a
            href={deviceHref(device)}
            className="advisor-action-btn advisor-action-btn--primary"
          >
            View details
          </a>

          {shopkeeper_code ? (
            <button
              type="button"
              className="advisor-code-btn"
              onClick={handleCopyCode}
              title="Copy store code for counter lookup"
              aria-label={`Copy store code ${shopkeeper_code}`}
            >
              <span>Code: <strong>{shopkeeper_code}</strong></span>
              <span className="advisor-copy-status">
                {copied ? (
                  <>
                    <Check size={11} className="inline-block mr-1 text-emerald-400" /> Copied
                  </>
                ) : (
                  'Copy'
                )}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
