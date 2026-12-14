/**
 * Device page — `/device/{slug-or-uuid}`.
 *
 * Reads `/devices/{identifier}`, which joins specs, scores, pros/cons, features,
 * USSD codes and category memberships in one payload. Every block below is
 * conditional on the row it comes from, so a device with only a name and a
 * price still renders a page instead of an empty shell.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Bell, Check, ExternalLink, Plus, ShoppingBag, Star, ThumbsUp } from 'lucide-react';

import DataState, { EmptyState } from './DataState';
import Pager from './Pager';
import PhoneCard from './PhoneCard';
import SiteNav from './SiteNav';
import CategoryIcon from './common/CategoryIcon';
import ScrollProgressLine from './common/ScrollProgressLine';
import HomeFooter from './home/HomeFooter';
import { apiPost, categoryHref, formatPrice } from '../lib/api';
import { breadcrumbJsonLd, absoluteUrl, useDocumentHead } from '../lib/head';
import { iconFor } from '../lib/icons';
import { useApi } from '../lib/useApi';
import { useAuth } from '../lib/useAuth';
import { useCompare } from '../lib/useCompare';
import { useLuxuryGridMotion } from '../lib/useLuxuryGridMotion';

gsap.registerPlugin(ScrollTrigger);

const SCORE_FIELDS = [
  ['overall_score', 'Overall'],
  ['performance_score', 'Performance'],
  ['camera_score', 'Camera'],
  ['battery_score', 'Battery'],
  ['display_score', 'Display'],
  ['value_score', 'Value'],
  ['build_score', 'Build'],
  ['software_score', 'Software'],
];

const SPEC_FIELDS = [
  ['processor_name', 'Chipset'],
  ['process_node', 'Process'],
  ['cpu_cores', 'CPU cores'],
  ['cpu_max_freq_ghz', 'Max clock', (value) => `${value} GHz`],
  ['gpu_name', 'GPU'],
  ['antutu_score', 'AnTuTu', (value) => Number(value).toLocaleString('en-IN')],
  ['geekbench_single', 'Geekbench single', (value) => Number(value).toLocaleString('en-IN')],
  ['geekbench_multi', 'Geekbench multi', (value) => Number(value).toLocaleString('en-IN')],
  ['ram_gb', 'RAM', (value) => `${value} GB`],
  ['storage_gb', 'Storage', (value) => `${value} GB`],
  ['storage_type', 'Storage type'],
  ['display_size_inch', 'Display size', (value) => `${value}"`],
  ['display_resolution', 'Resolution'],
  ['display_type', 'Panel'],
  ['refresh_rate_hz', 'Refresh rate', (value) => `${value} Hz`],
  ['peak_brightness_nit', 'Peak brightness', (value) => `${value} nits`],
  ['protection', 'Protection'],
  ['camera_primary_mp', 'Main camera', (value) => `${value} MP`],
  ['camera_ultra_mp', 'Ultra-wide', (value) => `${value} MP`],
  ['camera_tele_mp', 'Telephoto', (value) => `${value} MP`],
  ['camera_front_mp', 'Front camera', (value) => `${value} MP`],
  ['video_max_res', 'Max video'],
  ['battery_mah', 'Battery', (value) => `${value} mAh`],
  ['charging_watt', 'Wired charging', (value) => `${value} W`],
  ['wireless_watt', 'Wireless charging', (value) => `${value} W`],
  ['five_g', '5G', (value) => (value ? 'Yes' : 'No')],
  ['wifi_standard', 'Wi-Fi'],
  ['bluetooth_version', 'Bluetooth'],
  ['nfc', 'NFC', (value) => (value ? 'Yes' : 'No')],
  ['usb_type', 'USB'],
  ['os', 'OS'],
  ['ui_layer', 'UI layer'],
  ['guaranteed_updates', 'Guaranteed updates', (value) => `${value} years`],
  ['weight_grams', 'Weight', (value) => `${value} g`],
  ['dimensions', 'Dimensions'],
  ['build_material', 'Build'],
  ['ip_rating', 'Rating'],
];

function specRows(specs = {}) {
  return SPEC_FIELDS.reduce((rows, [key, label, format]) => {
    const raw = specs[key];
    if (raw === null || raw === undefined || raw === '') return rows;
    const text = format ? format(raw) : String(raw);
    if (text) rows.push({ key, label, text });
    return rows;
  }, []);
}

function ScoreGrid({ scores }) {
  if (!scores) return null;
  const cells = SCORE_FIELDS.filter(([key]) => Number(scores[key]) > 0);
  if (!cells.length) return null;
  const overall = cells.find(([key]) => key === 'overall_score');
  const rest = cells.filter(([key]) => key !== 'overall_score');
  return (
    <div className="device-scores">
      {overall ? (
        <p className="device-score-overall">
          <strong>{Number(scores.overall_score).toFixed(1)}</strong>
          <span>out of 100, overall</span>
        </p>
      ) : null}
      <dl className="device-score-list">
        {rest.map(([key, label]) => (
          <div key={key} className="device-score-row">
            <dt>{label}</dt>
            <dd>{Number(scores[key]).toFixed(1)}</dd>
            <span
              className="device-score-bar"
              style={{ '--score': `${Math.min(100, Number(scores[key]))}%` }}
              aria-hidden="true"
            />
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * `Product` structured data for the device page.
 *
 * Only facts the page already renders go in: a price is included only when the
 * row carries one, and `aggregateRating` only when real reviews exist. Emitting
 * an empty `offers` or a zero rating is worse than emitting nothing — search
 * engines treat it as spam.
 */
function productJsonLd(device, { path, images }) {
  const rating = device.reviews_summary;
  const numericPrice = Number(device.price);
  const hasPrice = Number.isFinite(numericPrice) && numericPrice > 0;

  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: device.name,
    url: path,
    brand: { '@type': 'Brand', name: device.brand?.name || 'RMDU Mobiles' },
  };

  if (images?.length) data.image = images;
  if (hasPrice) {
    data.offers = {
      '@type': 'Offer',
      price: numericPrice,
      priceCurrency: device.currency || 'INR',
      availability: 'https://schema.org/InStock',
      url: path,
    };
  }
  if (rating?.count && Number(rating.average_rating) > 0) {
    data.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(rating.average_rating),
      reviewCount: rating.count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return data;
}

export default function DevicePage({ identifier }) {
  const { data, error, loading, refetch } = useApi(`/devices/${encodeURIComponent(identifier)}`);
  const { user } = useAuth();
  const [activeImage, setActiveImage] = useState(null);
  const [brokenUrls, setBrokenUrls] = useState({});
  const [alertOpen, setAlertOpen] = useState(false);
  const [targetPrice, setTargetPrice] = useState('');
  const [alertFeedback, setAlertFeedback] = useState(null);
  const { isPinned, togglePin } = useCompare();
  const isDevicePinned = isPinned(data?.id) || isPinned(data?.slug);

  useEffect(() => {
    setActiveImage(null);
    setBrokenUrls({});
    setAlertOpen(false);
    setAlertFeedback(null);
  }, [identifier]);

  const similar = useApi(`/devices/${encodeURIComponent(data?.id || identifier)}/similar`, {
    params: { limit: 3 },
    skip: !data?.id,
  });

  const devicePageRef = useRef(null);
  const similarGridRef = useRef(null);
  const similarSignature = useMemo(
    () => (similar.data?.length ? similar.data.map((item) => item.id || item.slug).join('|') : ''),
    [similar.data],
  );
  useLuxuryGridMotion(similarGridRef, similarSignature);

  useEffect(() => {
    const scope = devicePageRef.current;
    if (!scope || !data?.id) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = gsap.context(() => {
      const heroImgCol = scope.querySelector('.device-hero > div:first-child');
      const heroMetaItems = scope.querySelectorAll(
        '.device-hero > div:nth-child(2) > .device-head-brand, .device-hero > div:nth-child(2) > .device-head-title, .device-hero > div:nth-child(2) > .device-head-price, .device-hero > div:nth-child(2) > .device-hero-actions, .device-hero > div:nth-child(2) > .device-scores',
      );
      if (heroImgCol) {
        gsap.fromTo(
          heroImgCol,
          { autoAlpha: 0, scale: 0.985 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.72,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,visibility',
          },
        );
      }
      if (heroMetaItems.length) {
        gsap.fromTo(
          heroMetaItems,
          { autoAlpha: 0, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.68,
            stagger: 0.06,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,visibility',
          },
        );
      }

      scope.querySelectorAll('.device-panel').forEach((panel) => {
        gsap.fromTo(
          panel,
          { autoAlpha: 0, y: 18 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.68,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: panel,
              start: 'top 93%',
              toggleActions: 'play none none none',
            },
          },
        );
      });
    }, devicePageRef);

    return () => ctx.revert();
  }, [data?.id]);

  const markBrokenUrl = (url) => {
    if (!url) return;
    setBrokenUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const notFound = error?.code === 'device_not_found';
  const rawGallery = [data?.image_url, ...(data?.gallery_urls || [])].filter(Boolean);
  const gallery = rawGallery.filter((url) => !brokenUrls[url]);
  const image = activeImage && !brokenUrls[activeImage] ? activeImage : gallery[0];
  const rows = specRows(data?.specs);

  /* The address a device is canonicalized on is its slug, not whatever the
   * visitor pasted: a UUID link and a slug link must not compete as two pages. */
  const path = `/device/${encodeURIComponent(data?.slug || identifier)}`;

  useDocumentHead({
    title: data?.name || (notFound ? 'Device not found' : 'Phone details'),
    description: data
      ? `${data.name}${data.brand?.name ? ` by ${data.brand.name}` : ''} at ${formatPrice(
          data.price,
          data.currency,
        )}. Scores, full specifications and the honest verdict from RMDU Mobiles.`
      : 'Phone specifications, scores and the honest verdict from RMDU Mobiles.',
    path,
    image: image || undefined,
    type: 'product',
    noindex: notFound,
    jsonLd: data
      ? [
          productJsonLd(data, { path: absoluteUrl(path), images: gallery.map(absoluteUrl) }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: data.name, path },
          ]),
        ]
      : undefined,
  });

  return (
    <div ref={devicePageRef} className="device-page">
      <ScrollProgressLine />
      <SiteNav action={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }} />

      <div className="device-wrap">
        {notFound ? (
          <EmptyState
            title="Device not found."
            hint={`Nothing in the catalog matches "${identifier}". It may have been removed, or the link is mistyped.`}
          />
        ) : (
          <DataState
            loading={loading}
            error={error}
            onRetry={refetch}
            errorLabel="This device could not load."
            rows={3}
            label="Loading device…"
          >
            {data ? (
              <>
                <section className="device-hero">
                  <div>
                    <div className={`device-gallery ${image ? 'is-photo' : ''}`}>
                      {image ? (
                        <img
                          key={image}
                          src={image}
                          alt={data.name}
                          className="device-gallery-img"
                          onError={() => markBrokenUrl(image)}
                        />
                      ) : (
                        <div className="lux-card-plaque" aria-hidden="true">
                          <span className="lux-card-plaque-line" />
                          <span className="lux-card-plaque-monogram">
                            {data.name?.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="lux-card-plaque-brand">
                            {data.brand?.name || 'RMDU Archive'}
                          </span>
                          <span className="lux-card-plaque-line" />
                        </div>
                      )}
                    </div>
                    {gallery.length > 1 ? (
                      <div className="device-gallery-thumbs">
                        {gallery.map((url, index) => (
                          <button
                            key={`${url}-${index}`}
                            type="button"
                            className={image === url ? 'is-active' : ''}
                            onClick={() => setActiveImage(url)}
                            aria-label={`View image ${index + 1}`}
                          >
                            <img src={url} alt="" onError={() => markBrokenUrl(url)} />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <p className="device-head-brand">{data.brand?.name || 'Unbranded'}</p>
                    <h1 className="device-head-title">{data.name}</h1>
                    <p className="device-head-price">{formatPrice(data.price, data.currency)}</p>

                    <div className="device-hero-actions">
                      <button
                        type="button"
                        onClick={() => togglePin(data)}
                        className={`device-pin-btn ${isDevicePinned ? 'is-pinned' : ''}`}
                      >
                        {isDevicePinned ? (
                          <>
                            <Check size={13} className="inline-block mr-1.5" /> Added to Comparison
                          </>
                        ) : (
                          <>
                            <Plus size={13} className="inline-block mr-1.5" /> Compare with Another Phone
                          </>
                        )}
                      </button>

                      {data.extra?.amazon_search_url ? (
                        <a
                          href={data.extra.amazon_search_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="lux-btn-retail device-action-link"
                        >
                          <ShoppingBag size={13} className="inline-block mr-1.5" /> Amazon
                        </a>
                      ) : null}

                      {data.extra?.flipkart_search_url ? (
                        <a
                          href={data.extra.flipkart_search_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="lux-btn-retail device-action-link"
                        >
                          <ShoppingBag size={13} className="inline-block mr-1.5" /> Flipkart
                        </a>
                      ) : null}

                      {data.extra?.official_spec_url ? (
                        <a
                          href={data.extra.official_spec_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="lux-btn-retail device-action-link"
                        >
                          <ExternalLink size={13} className="inline-block mr-1.5" /> Specs Source
                        </a>
                      ) : null}

                      <button
                        type="button"
                        className="lux-btn-retail device-action-link"
                        onClick={() => {
                          setAlertOpen((prev) => !prev);
                          if (!targetPrice && data.price) {
                            setTargetPrice(String(Math.max(1000, Math.round(Number(data.price) * 0.9))));
                          }
                        }}
                      >
                        <Bell size={13} className="inline-block mr-1.5" /> Price Alert
                      </button>
                    </div>

                    {alertOpen ? (
                      <div className="device-alert-box">
                        {user ? (
                          <form
                            className="device-alert-form"
                            onSubmit={async (event) => {
                              event.preventDefault();
                              setAlertFeedback(null);
                              try {
                                await apiPost('/me/price-alerts', {
                                  device_id: data.id,
                                  target_price: Number(targetPrice),
                                });
                                setAlertFeedback({ tone: 'ok', text: 'Price alert saved in your account.' });
                              } catch (err) {
                                setAlertFeedback({ tone: 'err', text: err.message });
                              }
                            }}
                          >
                            <input
                              type="number"
                              min="1"
                              required
                              value={targetPrice}
                              onChange={(e) => setTargetPrice(e.target.value)}
                              aria-label="Target price in INR"
                              placeholder="Target price"
                            />
                            <button type="submit" className="lux-btn-view" style={{ border: 0, cursor: 'pointer' }}>
                              Save alert
                            </button>
                          </form>
                        ) : (
                          <p className="account-row-meta">
                            <a href="/account" className="tbl-action-link">
                              Sign in on your account page
                            </a>{' '}
                            to get notified when this phone hits your target price.
                          </p>
                        )}
                        {alertFeedback ? (
                          <p className={`device-alert-msg is-${alertFeedback.tone}`}>{alertFeedback.text}</p>
                        ) : null}
                      </div>
                    ) : null}

                    {data.extra?.validation_note ? (
                      <div className="device-validation-note">
                        <strong>Market Note:</strong> {data.extra.validation_note}
                      </div>
                    ) : null}

                    {data.color_options?.length ? (
                      <div className="device-head-colors">
                        {data.color_options.map((color) => (
                          <span key={color}>{color}</span>
                        ))}
                      </div>
                    ) : null}

                    {data.categories?.length ? (
                      <div className="device-categories">
                        {data.categories.map((category) => (
                          <a key={category.id} href={categoryHref(category)}>
                            <CategoryIcon
                              slug={category.slug}
                              name={category.name}
                              icon={category.icon}
                              size={12}
                              strokeWidth={1.5}
                            />
                            <span>{category.name}</span>
                            {category.rank ? <span className="device-category-rank">#{category.rank}</span> : null}
                          </a>
                        ))}
                      </div>
                    ) : null}

                    <ScoreGrid scores={data.scores} />

                    {data.reviews_summary?.count ? (
                      <p className="data-state-label" style={{ marginTop: '18px' }}>
                        {data.reviews_summary.average_rating} / 5 from {data.reviews_summary.count}{' '}
                        {data.reviews_summary.count === 1 ? 'review' : 'reviews'}
                      </p>
                    ) : null}
                  </div>
                </section>

                {rows.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">Specifications</h2>
                    <dl className="device-spec-table">
                      {rows.map((row) => (
                        <div key={row.key} className="device-spec-row">
                          <dt>{row.label}</dt>
                          <dd>{row.text}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}

                {data.pros?.length || data.cons?.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">The honest verdict</h2>
                    <div className="device-pros-cons">
                      {data.pros?.length ? (
                        <ul className="is-pro">
                          {data.pros.map((item) => (
                            <li key={item.id}>{item.description}</li>
                          ))}
                        </ul>
                      ) : null}
                      {data.cons?.length ? (
                        <ul className="is-con">
                          {data.cons.map((item) => (
                            <li key={item.id}>{item.description}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                {data.features?.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">Features</h2>
                    <div className="device-feature-grid">
                      {data.features.map((feature) => {
                        const FeatureIcon = feature.icon ? iconFor(feature.icon, null) : null;
                        return (
                          <div key={feature.id} className="device-feature">
                            <strong>
                              {FeatureIcon ? <FeatureIcon size={12} className="inline-block mr-1.5" /> : null}
                              {feature.feature_name}
                            </strong>
                            <span>{feature.feature_value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : null}

                {data.ussd_codes?.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">Useful USSD codes</h2>
                    <div className="device-ussd-grid">
                      {data.ussd_codes.map((code) => (
                        <div key={code.id} className="device-ussd">
                          <code>{code.code}</code>
                          <span>{code.description}</span>
                          <small>
                            {code.category}
                            {code.is_universal ? ' · universal' : ''}
                          </small>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                <DeviceReviews deviceId={data.id} summary={data.reviews_summary} user={user} onPosted={refetch} />

                {similar.data?.length ? (
                  <section className="device-panel">
                    <h2 className="device-panel-title">Similar phones</h2>
                    <div ref={similarGridRef} className="phone-grid">
                      {similar.data.map((item) => (
                        <PhoneCard key={item.id} device={{ ...item, brand_name: item.brand?.name }} />
                      ))}
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}
          </DataState>
        )}
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}

function DeviceReviews({ deviceId, summary, user, onPosted }) {
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const list = useApi(`/devices/${encodeURIComponent(deviceId)}/reviews`, {
    params: { sort, page, page_size: 5 },
    skip: !deviceId,
  });

  const submitReview = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await apiPost(`/devices/${encodeURIComponent(deviceId)}/reviews`, {
        rating: Number(rating),
        title: title.trim() || null,
        review_text: reviewText.trim() || null,
      });
      setTitle('');
      setReviewText('');
      setFeedback({
        tone: 'ok',
        text: 'Review submitted. It will appear here after moderation.',
      });
      list.refetch();
      onPosted?.();
    } catch (err) {
      setFeedback({ tone: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const voteHelpful = async (reviewId) => {
    setFeedback(null);
    try {
      await apiPost(`/devices/${encodeURIComponent(deviceId)}/reviews/${reviewId}/helpful`);
      list.refetch();
    } catch (err) {
      setFeedback({ tone: 'err', text: err.message });
    }
  };

  const items = list.data?.items || [];

  return (
    <section className="device-panel">
      <div className="account-head" style={{ marginBottom: '16px' }}>
        <div>
          <h2 className="device-panel-title" style={{ marginBottom: '4px' }}>
            Community reviews
          </h2>
          {summary?.count ? (
            <p className="account-row-meta">
              <Star size={12} className="inline-block mr-1" />
              {summary.average_rating} / 5 across {summary.count}{' '}
              {summary.count === 1 ? 'review' : 'reviews'}
            </p>
          ) : null}
        </div>
        <select
          aria-label="Sort reviews"
          className="compare-priority-select"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="newest">Newest</option>
          <option value="rating">Highest rated</option>
          <option value="helpful">Most helpful</option>
        </select>
      </div>

      {user ? (
        <form className="account-form" style={{ marginBottom: '22px' }} onSubmit={submitReview}>
          <label className="account-field">
            <span>Rating</span>
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              <option value={5}>5 — Excellent</option>
              <option value={4}>4 — Very good</option>
              <option value={3}>3 — Solid</option>
              <option value={2}>2 — Mixed</option>
              <option value={1}>1 — Skip</option>
            </select>
          </label>
          <label className="account-field">
            <span>Headline</span>
            <input
              type="text"
              maxLength={120}
              placeholder="Short summary of your experience"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="account-field account-field--wide">
            <span>Review</span>
            <textarea
              rows={3}
              maxLength={3000}
              placeholder="Camera, battery life, thermals, or software notes…"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
            />
          </label>
          <div className="account-form-actions">
            <button type="submit" className="button" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit review'}
            </button>
          </div>
        </form>
      ) : (
        <p className="account-row-meta" style={{ marginBottom: '18px' }}>
          <a href="/account" className="tbl-action-link">
            Sign in on your account page
          </a>{' '}
          to write a review or mark reviews helpful.
        </p>
      )}

      {feedback ? <p className={`device-alert-msg is-${feedback.tone}`}>{feedback.text}</p> : null}

      <DataState loading={list.loading} error={list.error} onRetry={list.refetch}>
        {items.length ? (
          <div className="account-list">
            {items.map((rev) => (
              <article key={rev.id} className="review-card">
                <div className="retail-card-meta">
                  <strong>
                    {rev.rating}/5 {rev.title ? `— ${rev.title}` : ''}
                  </strong>
                  <span className="account-row-meta">
                    {rev.author?.name || 'RMDU reader'}
                    {rev.verified_owner ? ' · Verified owner' : ''}
                  </span>
                </div>
                {rev.review_text ? <p className="review-card-body">{rev.review_text}</p> : null}
                <div className="review-card-foot">
                  <button
                    type="button"
                    className="lux-btn-retail"
                    disabled={!user}
                    onClick={() => voteHelpful(rev.id)}
                    title={user ? 'Mark review as helpful' : 'Sign in to vote'}
                  >
                    <ThumbsUp size={12} className="inline-block mr-1" /> Helpful ({rev.helpful_votes || 0})
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="No published reviews yet" hint="Be the first reader to share real-world feedback." />
        )}
      </DataState>

      <Pager meta={list.data?.meta} onPage={setPage} />
    </section>
  );
}
