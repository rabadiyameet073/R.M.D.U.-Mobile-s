/**
 * RmduLoader — bespoke luxury orbital monogram loader inspired by haute-horology
 * & Rolls-Royce split-arc emblem timing, tailored to RMDU Mobiles' champagne
 * gold & architectural `R` crest geometry.
 *
 * Separate stacked `<svg>` boxes guarantee CSS `transform: rotate(...)` pivots
 * cleanly around exact geometric `50% 50%` across Chrome, Brave, Firefox, and Safari.
 *
 * Variants:
 * - `crest`: Bare orbital split-arc halo wrapping an injected child emblem
 *   (used by the cold boot `<Preloader />` around `logo.png`).
 * - `splash`: Centered full-stage route-chunk loader (`min-height: 52vh`).
 * - `inline`: Section data-fetch state with optional chamfered hairline shimmer bars.
 * - `compact`: Minimal inline orbital crest + whisper label (filter drawers, chat).
 * - `media`: Overlay centered inside buffering hero/tile video containers.
 */

import React from 'react';

export function RmduOrbitSvg({ className = '', showCrest = true }) {
  return (
    <div className={`rmdu-loader-stack ${className}`.trim()} aria-hidden="true">
      {/* Subtle architectural reference hairline */}
      <svg className="rmdu-loader-svg rmdu-loader-svg--track" viewBox="0 0 120 120" fill="none">
        <circle cx="60" cy="60" r="50" stroke="currentColor" strokeWidth="0.75" opacity="0.16" />
      </svg>

      {/* Primary brushed-gold opposite split orbital arcs */}
      <svg className="rmdu-loader-svg rmdu-loader-ring-outer" viewBox="0 0 120 120" fill="none">
        <path
          d="M 60 6 A 54 54 0 0 1 114 60"
          stroke="var(--accent, #c9a96e)"
          strokeWidth="1.6"
          strokeLinecap="butt"
        />
        <path
          d="M 60 114 A 54 54 0 0 1 6 60"
          stroke="var(--accent, #c9a96e)"
          strokeWidth="1.6"
          strokeLinecap="butt"
        />
      </svg>

      {/* Secondary warm-pearl counter-orbital precision arcs */}
      <svg className="rmdu-loader-svg rmdu-loader-ring-inner" viewBox="0 0 120 120" fill="none">
        <path
          d="M 28.9 28.9 A 44 44 0 0 1 85.4 24.1"
          stroke="currentColor"
          strokeWidth="1.15"
          strokeLinecap="butt"
          opacity="0.58"
        />
        <path
          d="M 91.1 91.1 A 44 44 0 0 1 34.6 95.9"
          stroke="currentColor"
          strokeWidth="1.15"
          strokeLinecap="butt"
          opacity="0.58"
        />
      </svg>

      {/* Centered RMDU architectural crest emblem */}
      {showCrest ? (
        <svg className="rmdu-loader-svg rmdu-loader-monogram" viewBox="0 0 120 120" fill="none">
          <rect
            x="43"
            y="38"
            width="34"
            height="44"
            stroke="currentColor"
            strokeWidth="1.25"
            opacity="0.88"
          />
          <rect
            x="46.5"
            y="41.5"
            width="27"
            height="37"
            stroke="var(--accent, #c9a96e)"
            strokeWidth="0.75"
            opacity="0.6"
          />
          <text
            x="60"
            y="67"
            textAnchor="middle"
            fill="currentColor"
            fontSize="22"
            fontWeight="400"
            letterSpacing="0.06em"
            className="rmdu-loader-glyph"
          >
            R
          </text>
        </svg>
      ) : null}
    </div>
  );
}

export default function RmduLoader({
  variant = 'inline',
  size = 'md',
  label = '',
  rows = 0,
  decorative = false,
  className = '',
  orbitRef = null,
  children = null,
}) {
  const showCrest = !children;

  if (variant === 'crest') {
    return (
      <div className={`rmdu-preloader-crest rmdu-loader--${size} ${className}`.trim()}>
        <div ref={orbitRef} className="rmdu-preloader-orbit" aria-hidden="true">
          <RmduOrbitSvg showCrest={false} />
        </div>
        {children}
      </div>
    );
  }

  const classes = [
    'rmdu-loader',
    `rmdu-loader--${variant}`,
    `rmdu-loader--${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const statusProps = decorative
    ? { 'aria-hidden': 'true' }
    : { role: 'status', 'aria-live': 'polite' };

  return (
    <div className={classes} {...statusProps}>
      <div className="rmdu-loader-emblem" ref={orbitRef} aria-hidden="true">
        <RmduOrbitSvg showCrest={showCrest} />
        {children}
      </div>

      {rows > 0 ? (
        <div className="data-state-skeleton" aria-hidden="true">
          {Array.from({ length: rows }).map((_, index) => (
            <span
              key={index}
              className="data-state-skeleton-bar"
              style={{ animationDelay: `${index * 0.14}s` }}
            />
          ))}
        </div>
      ) : null}

      {label ? <p className="rmdu-loader-label">{label}</p> : null}
    </div>
  );
}
