/**
 * Category gallery — the homepage's "Explore The Range" editorial showcase.
 *
 * Designed in the spirit of Rolls-Royce's "Explore Further" collection cards:
 * unobstructed looping video above, crisp 0px architectural geometry, a 1px
 * vertical champagne hairline framing wide-tracked light uppercase titles,
 * concise editorial copy, and a quiet "Discover" link — zero neon glows,
 * device pill clutter, or counts.
 *
 * Every tile comes live from `categories` in the database.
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
          {tiles.map((category) => (
            <a
              key={category.id}
              className="live-category-card"
              href={categoryHref(category)}
            >
              <div className="live-category-stage">
                {category.hero_video_url ? (
                  <div className="live-category-media">
                    {/* Continuous loop on pre-optimized clips (~1.8 MB total across all tiles). */}
                    <LazyVideo
                      src={category.hero_video_url}
                      poster={category.cover_image_url}
                      continuous
                    />
                  </div>
                ) : category.cover_image_url ? (
                  <div className="live-category-media">
                    <img src={category.cover_image_url} alt="" aria-hidden="true" />
                  </div>
                ) : null}
                <div className="live-category-overlay" />
              </div>

              <div className="live-category-body">
                <div className="live-category-head">
                  <span className="live-category-icon" aria-hidden="true">
                    <CategoryIcon
                      slug={category.slug}
                      name={category.name}
                      icon={category.icon}
                      size={15}
                      strokeWidth={1.35}
                    />
                  </span>
                  <h3 className="live-category-name">{category.name}</h3>
                </div>

                {category.subtitle || category.description ? (
                  <p className="live-category-sub">{category.subtitle || category.description}</p>
                ) : null}

                <span className="live-category-cta">
                  Discover <span className="arrow" aria-hidden="true">→</span>
                </span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <EmptyState />
      )}
    </DataState>
  );
}
