/**
 * Category gallery: the home page's "Explore the range" tiles.
 *
 * Each tile renders in this order: the category's signature looping video
 * (with cover_image_url as poster when set), a cover image set in the admin
 * panel, then the top-ranked phone's photo as a final fallback.
 *
 * Every tile comes live from `categories` in the database.
 */

import React from 'react';

import { categoryHref } from '../../lib/api';
import DataState, { EmptyState } from '../DataState';
import LazyVideo from '../LazyVideo';

/** The highest-ranked phone in the category that has a photo. */
function leadPhone(category) {
  const row = (category.devices || []).find((item) => item.device?.image_url);
  return row ? { ...row.device, rank: row.rank } : null;
}

function TileStage({ category, lead }) {
  if (category.hero_video_url) {
    return (
      <div className="live-category-stage">
        <div className="live-category-media">
          <LazyVideo
            src={category.hero_video_url}
            poster={category.cover_image_url || undefined}
            continuous
          />
        </div>
      </div>
    );
  }
  if (category.cover_image_url) {
    return (
      <div className="live-category-stage">
        <div className="live-category-media">
          <img src={category.cover_image_url} alt="" loading="lazy" decoding="async" />
        </div>
      </div>
    );
  }
  if (lead) {
    return (
      <div className="live-category-stage is-photo">
        <img src={lead.image_url} alt="" loading="lazy" decoding="async" />
      </div>
    );
  }
  return <div className="live-category-stage" />;
}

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
        <div className={`live-category-grid live-category-grid--count-${tiles.length}`}>
          {tiles.map((category) => {
            const lead = leadPhone(category);
            const summary = category.subtitle || category.description;
            return (
              <a key={category.id} className="live-category-card" href={categoryHref(category)}>
                <TileStage category={category} lead={lead} />
                <div className="live-category-body">
                  <h3 className="live-category-name">{category.name}</h3>
                  {summary ? <p className="live-category-sub">{summary}</p> : null}
                  {lead?.rank ? (
                    <p className="live-category-cta">
                      <span>#{lead.rank}</span>
                      {lead.name}
                    </p>
                  ) : null}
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
