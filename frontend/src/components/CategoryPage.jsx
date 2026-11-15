/**
 * Category page — fully data-driven.
 *
 * The page is addressed by whatever slug the URL carries and asks
 * `/site/categories/{slug}` for its header copy and its ranked members. That
 * means a row inserted into `categories` (in SQL or through the console) gets a
 * working page — hero video, highlights, ranked grid — with no code change and
 * no deploy.
 */

import React, { useEffect, useMemo, useState } from 'react';

import DataState, { EmptyState } from './DataState';
import LazyVideo from './LazyVideo';
import Pager from './Pager';
import PhoneCard from './PhoneCard';
import SiteNav from './SiteNav';
import FilterBar from './filters/FilterBar';
import { breadcrumbJsonLd, useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';

const PAGE_SIZE = 12;

/** `#rrggbb` → `rgba(...)`, so the accent can also be used at partial opacity. */
function hexToRgba(hex, alpha = 1) {
  if (typeof hex !== 'string') return undefined;
  const value = hex.trim().replace(/^#/, '');
  const expanded = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  if (!/^[0-9a-f]{6}$/i.test(expanded)) return undefined;
  const int = parseInt(expanded, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function CategoryPage({ slug }) {
  const [page, setPage] = useState(1);
  const [ranking, setRanking] = useState('manual');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [maxPrice, setMaxPrice] = useState(160000);
  const [sortBy, setSortBy] = useState('relevance');

  /* A new slug is a new page: both controls reset rather than carrying a page
   * number that may not exist in the next category. */
  useEffect(() => {
    setPage(1);
    setRanking('manual');
    setSelectedBrand('');
    setMaxPrice(160000);
    setSortBy('relevance');
  }, [slug]);

  const { data, error, loading, refetch } = useApi(`/site/categories/${encodeURIComponent(slug)}`, {
    params: { page, page_size: PAGE_SIZE, ranking },
  });

  const themeVars = useMemo(() => {
    const accent = hexToRgba(data?.color_hex);
    if (!accent) return undefined;
    return {
      '--category-accent': accent,
      '--category-accent-soft': hexToRgba(data.color_hex, 0.6),
      '--category-cta-border': hexToRgba(data.color_hex, 0.45),
    };
  }, [data?.color_hex]);

  const notFound = error?.code === 'category_not_found';
  const members = data?.devices || [];
  const meta = data?.meta;
  const highlights = data?.highlights || [];
  const path = `/${encodeURIComponent(slug)}`;

  const filteredMembers = useMemo(() => {
    let list = [...members];
    if (selectedBrand) {
      list = list.filter((item) => {
        const brand = (item.device?.brand?.name || item.device?.brand || '').toLowerCase();
        return brand === selectedBrand.toLowerCase();
      });
    }
    if (maxPrice < 160000) {
      list = list.filter((item) => (item.device?.price || 0) <= maxPrice);
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.device?.price || 0) - (b.device?.price || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.device?.price || 0) - (a.device?.price || 0));
    } else if (sortBy === 'score_desc') {
      list.sort((a, b) => (b.device?.overall_score || 0) - (a.device?.overall_score || 0));
    }
    return list;
  }, [members, selectedBrand, maxPrice, sortBy]);

  /* Module 02 §6: a category with fewer than three ranked phones is thin
   * content, so it stays `noindex, follow` and out of the sitemap until it has
   * something worth indexing. The check waits for `data` — before it arrives
   * every page looks empty, and flipping a real page to noindex mid-flight is
   * worse than the one render of delay. */
  const deviceCount = meta?.total ?? members.length;
  const thin = Boolean(data) && !notFound && deviceCount < 3;

  /* A slug that resolved to nothing is not a category page: it must not claim a
   * category title (the URL segment is the only thing there is to call it) and
   * it must stay out of the index. */
  useDocumentHead({
    title: notFound ? 'Nothing found' : data?.name ? `${data.name} — ranked phones` : `${slug} — category`,
    description: notFound
      ? 'That address does not match a published RMDU Mobiles category. Browse the full catalog instead.'
      : data?.subtitle ||
        data?.description ||
        `Every ${data?.name || slug} phone RMDU Mobiles has scored, ranked by how it actually performs.`,
    path,
    image: notFound ? undefined : data?.cover_image_url || undefined,
    noindex: notFound || thin,
    jsonLd:
      data?.name && !notFound
        ? breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: data.name, path },
          ])
        : undefined,
  });

  return (
    <div className="category-page" style={themeVars}>
      <SiteNav action={{ label: 'Contact', href: '/', ariaLabel: 'Go to contact section on homepage' }} />

      {notFound ? (
        <section className="category-content-wrap category-content-wrap--standalone">
          <article className="category-content-card">
            <h2>Nothing here yet</h2>
            <p>
              No category matches <strong>{slug}</strong>. It may have been unpublished, or the address
              is mistyped.
            </p>
            <a href="/" className="category-cta">
              Back to all categories
            </a>
          </article>
        </section>
      ) : (
        <>
          <section className="category-hero">
            {data?.hero_video_url ? (
              <LazyVideo
                className="category-hero-video"
                src={data.hero_video_url}
                poster={data?.cover_image_url}
                priority
              />
            ) : data?.cover_image_url ? (
              <img className="category-hero-video" src={data.cover_image_url} alt="" aria-hidden="true" />
            ) : null}
            <div className="category-hero-overlay" />

            <div className="category-hero-content">
              <p className="category-eyebrow">{data?.icon ? `${data.icon} ` : ''}RMDU Category</p>
              <h1>{data?.name || slug}</h1>
              <p>{data?.subtitle || data?.description || 'Curated by how the phone actually performs.'}</p>
              <a href="/" className="category-cta">
                Explore More Categories
              </a>
            </div>
          </section>

          {data?.description || highlights.length ? (
            <section className="category-content-wrap">
              {data?.description ? (
                <article className="category-content-card">
                  <h2>Why {data.name}</h2>
                  <p>{data.description}</p>
                </article>
              ) : null}

              {highlights.length ? (
                <article className="category-content-card">
                  <h2>What We Evaluate</h2>
                  <ul className="category-highlight-list">
                    {highlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ) : null}
            </section>
          ) : null}

          <section className="category-members">
            <div className="category-toolbar">
              <p className="category-toolbar-count">
                {meta ? `${meta.total} ranked ${meta.total === 1 ? 'device' : 'devices'}` : 'Loading members…'}
              </p>
              <div className="category-toolbar-group" role="group" aria-label="Ranking mode">
                <button
                  type="button"
                  className={`category-toggle ${ranking === 'manual' ? 'is-active' : ''}`}
                  onClick={() => {
                    setRanking('manual');
                    setPage(1);
                  }}
                >
                  Editor ranking
                </button>
                <button
                  type="button"
                  className={`category-toggle ${ranking === 'auto' ? 'is-active' : ''}`}
                  onClick={() => {
                    setRanking('auto');
                    setPage(1);
                  }}
                >
                  Score ranking
                </button>
              </div>
            </div>

            <FilterBar
              selectedBrand={selectedBrand}
              onBrandChange={setSelectedBrand}
              maxPrice={maxPrice}
              onMaxPriceChange={setMaxPrice}
              sortBy={sortBy}
              onSortChange={setSortBy}
              totalResults={filteredMembers.length}
              onReset={() => {
                setSelectedBrand('');
                setMaxPrice(160000);
                setSortBy('relevance');
              }}
            />

            <DataState
              loading={loading}
              error={error}
              onRetry={refetch}
              errorLabel="This category could not load."
              rows={4}
              label="Loading ranked devices…"
            >
              {filteredMembers.length ? (
                <>
                  <div className="phone-grid">
                    {filteredMembers.map((item) => (
                      <PhoneCard
                        key={item.device?.id || `${item.rank}-${item.device?.name}`}
                        device={{ ...item.device, brand_name: item.device?.brand?.name }}
                        rank={item.rank}
                        secondaryScore={item.category_score}
                      />
                    ))}
                  </div>

                  <Pager meta={meta} page={page} onChange={setPage} label="Category pages" />
                </>
              ) : (
                <EmptyState
                  title="No devices match these filters."
                  hint="Try adjusting the budget slider or selecting a different brand filter."
                />
              )}
            </DataState>
          </section>
        </>
      )}
    </div>
  );
}
