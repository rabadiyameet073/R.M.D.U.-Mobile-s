/**
 * Category page — fully data-driven.
 *
 * The page is addressed by whatever slug the URL carries and asks
 * `/site/categories/{slug}` for its header copy, while delegating the
 * complete phone recommendation index and tier filtering to the unified
 * DynamicPhoneSection component.
 */

import React, { useMemo } from 'react';

import LazyVideo from './LazyVideo';
import SiteNav from './SiteNav';
import DynamicPhoneSection from './sections/DynamicPhoneSection';
import HomeFooter from './home/HomeFooter';
import { breadcrumbJsonLd, useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';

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
  const { data, error } = useApi(`/site/categories/${encodeURIComponent(slug)}`);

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
  const highlights = data?.highlights || [];
  const path = `/${encodeURIComponent(slug)}`;

  useDocumentHead({
    title: notFound ? 'Nothing found' : data?.name ? `${data.name} — ranked phones` : `${slug} — category`,
    description: notFound
      ? 'That address does not match a published RMDU Mobiles category. Browse the full catalog instead.'
      : data?.subtitle ||
        data?.description ||
        `Every ${data?.name || slug} phone RMDU Mobiles has scored, ranked by how it actually performs.`,
    path,
    image: notFound ? undefined : data?.cover_image_url || undefined,
    noindex: notFound,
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

          {/* ── Single Master Component Re-rendered for this category ── */}
          <DynamicPhoneSection
            initialCategory={slug}
            eyebrow={`Verified Category Rankings · ${data?.name || slug}`}
            title={`${data?.name || slug} Recommendations`}
            subtitle={data?.subtitle || `Every ${data?.name || slug} smartphone scored and ranked across 6 budget tiers.`}
          />
        </>
      )}
      <HomeFooter showFeatures={false} />
    </div>
  );
}
