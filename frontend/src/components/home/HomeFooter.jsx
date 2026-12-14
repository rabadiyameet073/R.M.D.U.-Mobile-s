/**
 * Site footer.
 *
 * Content comes from the `footer` and `site` settings (Admin → Site content):
 * feature pillars, editorial/section links, social profiles, note and copyright.
 * Pass `settings` when the page already has them (the home page gets them in
 * `/site/home`); otherwise the footer reads them itself.
 */

import React, { useEffect, useRef, useState } from 'react';

import { useSiteSettings } from '../../lib/useSiteSettings';
import defaultLogo from '/media/logo.png';

/** Brand marks (24×24 paths). Add a network here to make it available. */
const SOCIAL_ICONS = {
  youtube: {
    label: 'YouTube',
    path: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  },
  instagram: {
    label: 'Instagram',
    path: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z',
  },
  linkedin: {
    label: 'LinkedIn',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  x: {
    label: 'X (Twitter)',
    path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
};

const asList = (value) => (Array.isArray(value) ? value : []);

const SHOWCASE_MEDIA_FALLBACKS = [
  '/media/posters/goat.webp',
  '/media/posters/camera.webp',
  '/media/posters/bgv3.webp',
];
const SHOWCASE_HREF_FALLBACKS = ['/search?sort=score_desc', '/#categories', '/#trust'];

export function FooterEditorialBand({ features, title, subtitle }) {
  const items = asList(features);
  if (!items.length) return null;
  const heading = (typeof title === 'string' && title.trim()) || 'Explore Further';
  const sub = (typeof subtitle === 'string' && subtitle.trim()) || 'Continue Your Research';
  return (
    <section id="standards" className="footer-showcase-band" aria-label={heading}>
      <div className="footer-showcase-inner">
        <header className="footer-showcase-header">
          <h2 className="footer-showcase-title">{heading}</h2>
          <p className="footer-showcase-subtitle">{sub}</p>
        </header>

        <div className="footer-features">
          {items.map((card, index) => {
            const mediaSrc = card.image || SHOWCASE_MEDIA_FALLBACKS[index % SHOWCASE_MEDIA_FALLBACKS.length];
            const cardHref = card.href || SHOWCASE_HREF_FALLBACKS[index % SHOWCASE_HREF_FALLBACKS.length];
            return (
              <article className="footer-feature-card" key={card.title || index}>
                {mediaSrc ? (
                  <div className="footer-feature-media" aria-hidden="true">
                    <img src={mediaSrc} alt="" loading="lazy" decoding="async" />
                  </div>
                ) : null}
                <div className="footer-feature-body">
                  {cardHref ? (
                    <a className="footer-feature-link" href={cardHref} aria-label={card.title}>
                      <h3>{card.title}</h3>
                    </a>
                  ) : (
                    <h3>{card.title}</h3>
                  )}
                  <p>{card.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function HomeFooter({
  categories: _categories,
  logoImg = defaultLogo,
  showFeatures = false,
  settings: propSettings,
  waitForParent = false,
  fixedReveal = false,
}) {
  const footerRef = useRef(null);
  const [revealHeight, setRevealHeight] = useState(null);

  const hasPropSettings = Boolean(propSettings && Object.keys(propSettings).length);
  const fetched = useSiteSettings({ skip: waitForParent || hasPropSettings });
  const settings = hasPropSettings ? propSettings : fetched.settings;
  const site = settings.site || {};
  const footer = settings.footer || {};

  const social = asList(footer.social).filter(
    (item) => item && item.href && SOCIAL_ICONS[String(item.network || '').toLowerCase()]
  );

  // Measure the real rendered height so the curtain-reveal spacer never clips
  // or leaves a gap when admin edits footer features, links, or social icons.
  useEffect(() => {
    if (!fixedReveal) return undefined;
    const node = footerRef.current;
    if (!node) return undefined;
    const update = () => {
      const h = Math.ceil(node.getBoundingClientRect().height);
      if (h > 0) setRevealHeight(h);
    };
    update();
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [fixedReveal, showFeatures, social.length, asList(footer.links).length, Boolean(footer.note), Boolean(site.footer_tagline), Boolean(site.copyright)]);

  const spacerStyle = revealHeight ? { height: `${revealHeight}px` } : undefined;
  const footerStyle = fixedReveal && revealHeight ? { '--footer-height': `${revealHeight}px` } : undefined;

  const handleFooterFocusCapture = () => {
    if (!fixedReveal || !footerRef.current || typeof window === 'undefined') return;
    if (window.getComputedStyle(footerRef.current).position !== 'fixed') return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (window.scrollY < maxScroll - 8) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: maxScroll, behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <>
      {/* Invisible spacer allowing `.main-content` to glide up and unveil the fixed footer */}
      {fixedReveal ? <div className="footer-spacer" style={spacerStyle} aria-hidden="true" /> : null}
      <footer
        ref={footerRef}
        className={`footer${fixedReveal ? ' footer--reveal' : ''}`}
        id="footer"
        style={footerStyle}
        onFocusCapture={handleFooterFocusCapture}
      >
        {showFeatures ? (
          <FooterEditorialBand
            features={footer.features}
            title={footer.showcase_title}
            subtitle={footer.showcase_subtitle}
          />
        ) : null}

        <div className="footer-logo-section">
          <a href="/" className="footer-logo-link" aria-label={`${site.name || ''} Home`}>
            <img
              src={logoImg || defaultLogo}
              alt={site.name || ''}
              width="500"
              height="500"
              loading="lazy"
              decoding="async"
              className="footer-logo"
            />
          </a>
          {site.footer_tagline ? <p className="footer-tagline">{site.footer_tagline}</p> : null}
        </div>

        <div className="footer-main-band">
          <div className="footer-main-row">
            <div className="footer-link-rows">
              {asList(footer.links).map((link) => (
                <a key={`${link.label}-${link.href}`} href={link.href}>
                  {link.label}
                </a>
              ))}
            </div>

            {social.length > 0 && (
              <div className="footer-social" aria-label="Social Channels">
                {social.map((item) => {
                  const icon = SOCIAL_ICONS[String(item.network).toLowerCase()];
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      aria-label={icon.label}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg viewBox="0 0 24 24">
                        <path d={icon.path} />
                      </svg>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom-inner">
            <div className="footer-legal">
              {footer.note && <p className="footer-note">{footer.note}</p>}
              {site.copyright ? (
                <p className="footer-copy">
                  &copy; {new Date().getFullYear()} {site.copyright}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
