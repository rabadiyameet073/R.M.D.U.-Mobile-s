/**
 * Category tiles — the home page's "Explore The Range" grid.
 *
 * Every tile is one `categories` row: name, icon, accent colour, subtitle,
 * hero video, and the first members of its ranking. Publishing a new category
 * therefore adds a tile, and re-ordering `display_order` re-orders the grid,
 * with no frontend change.
 */

import React from 'react';

import { categoryHref } from '../../lib/api';
import DataState, { EmptyState } from '../DataState';
import LazyVideo from '../LazyVideo';
import CategoryIcon from '../common/CategoryIcon';

export default function LiveCategories({ categories, loading, error, onRetry, limit = 6 }) {
  const tiles = (categories || []).slice(0, limit);
  const isEmpty = !loading && !error && !tiles.length;

  return (
    <DataState
      loading={loading}
      error={error}
      onRetry={onRetry}
      errorLabel="Categories could not load."
      rows={3}
      label="Loading categories…"
      empty={isEmpty}
      emptyTitle="No categories published yet."
      emptyHint="Add a category in the admin console and its tile appears here on the next visit."
    >
      {tiles.length ? (
        <div className="live-category-grid">
          {tiles.map((category) => {
            const members = category.devices || [];
            return (
              <a
                key={category.id}
                className="live-category-card"
                href={categoryHref(category)}
                style={category.color_hex ? { '--card-accent': category.color_hex } : undefined}
              >
                {category.hero_video_url ? (
                  <div className="live-category-media">
                    {/* Up to six tiles a page, and a single clip here can be
                        24 MB: none of them is fetched until it is on screen. */}
                    <LazyVideo src={category.hero_video_url} poster={category.cover_image_url} />
                  </div>
                ) : category.cover_image_url ? (
                  <div className="live-category-media">
                    <img src={category.cover_image_url} alt="" aria-hidden="true" />
                  </div>
                ) : null}

                <div className="live-category-overlay" />
                <div className="live-category-glow" aria-hidden="true" />

                <div className="live-category-body">
                  <div className="live-category-icon-wrap">
                    <span className="live-category-icon" aria-hidden="true">
                      <CategoryIcon slug={category.slug} name={category.name} size={18} />
                    </span>
                  </div>
                  <h3 className="live-category-name">{category.name}</h3>

                  {category.subtitle || category.description ? (
                    <p className="live-category-sub">{category.subtitle || category.description}</p>
                  ) : null}

                  {members.length ? (
                    <div className="live-category-members">
                      {members.slice(0, 3).map((entry) => (
                        <span key={entry.device?.id || entry.device?.name} className="live-category-pill">
                          <strong className="live-category-pill-rank">{entry.rank ? `#${entry.rank}` : '•'}</strong>
                          <span className="live-category-pill-name">{entry.device?.name}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="live-category-meta">
                    <span className="live-category-count-badge">
                      {category.device_count ?? 0} {(category.device_count ?? 0) === 1 ? 'Device' : 'Devices'}
                    </span>
                    <span className="live-category-cta-pill">
                      Explore <span className="arrow">→</span>
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      ) : (
        <EmptyState />
      )}
    </DataState>
  );
}
