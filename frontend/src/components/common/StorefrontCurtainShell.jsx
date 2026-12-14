/**
 * StorefrontCurtainShell — shared luxury page shell matching the Home page vibe.
 *
 * Wraps Category and Search pages in the exact Home architectural stack:
 * 1. Film-grain texture patina (`div.film-grain`)
 * 2. Fixed frosty top navigation (`SiteNav`) cleanly outside `.main-content`
 * 3. Foreground curtain (`main.main-content.storefront-main`) ending with the
 *    3-column `#141416` `FooterEditorialBand`
 * 4. Fixed two-layer Rolls-Royce reveal footer (`HomeFooter fixedReveal`)
 * 5. GSAP hero entrance, ambient hero-bg scroll parallax, editorial scroll
 *    stagger, and ResizeObserver-driven ScrollTrigger synchronization.
 */

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import SiteNav from '../SiteNav';
import HomeFooter, { FooterEditorialBand } from '../home/HomeFooter';
import ScrollProgressLine from './ScrollProgressLine';
import { useSiteSettings } from '../../lib/useSiteSettings';

gsap.registerPlugin(ScrollTrigger);

export default function StorefrontCurtainShell({
  className = '',
  style,
  navAction,
  motionKey = 'page',
  editorialKey = '',
  overlay = null,
  children,
}) {
  const shellRef = useRef(null);
  const mainRef = useRef(null);
  const { settings: siteSettings } = useSiteSettings();
  const footerCopy = siteSettings.footer || {};
  const footerFeatures = Array.isArray(footerCopy.features) ? footerCopy.features : [];
  const footerFeatureCount = footerFeatures.length;

  /* 1. Hero entrance choreography + subtle hero video parallax on route switch */
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      main
        .querySelectorAll(
          '.hero-title, .hero-description, .hero-content .hero-actions, .hero-content .search-form, .scroll-indicator',
        )
        .forEach((el) => {
          el.style.opacity = '1';
          el.style.visibility = 'visible';
          el.style.transform = 'none';
        });
      return undefined;
    }

    const ctx = gsap.context(() => {
      const heroTargets = main.querySelectorAll(
        '.hero-content .hero-title, .hero-content .hero-description, .hero-content .hero-actions, .hero-content .search-form, .hero-section .scroll-indicator',
      );
      if (heroTargets.length) {
        gsap.fromTo(
          heroTargets,
          { y: 18, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.76,
            stagger: 0.09,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
          },
        );
      }

      main.querySelectorAll('.hero-bg').forEach((bg) => {
        if (!bg.parentElement) return;
        gsap.to(bg, {
          yPercent: 18,
          ease: 'none',
          force3D: true,
          scrollTrigger: {
            trigger: bg.parentElement,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      });

      const toolbarTargets = main.querySelectorAll('.collection-bar, .search-meta');
      if (toolbarTargets.length) {
        gsap.fromTo(
          toolbarTargets,
          { y: 14, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.65,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: toolbarTargets[0],
              start: 'top 94%',
              toggleActions: 'play none none none',
            },
          },
        );
      }
    }, shellRef);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [motionKey]);

  /* 2. Editorial intro cards reveal (only re-runs when route or editorial presence flips) */
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      main.querySelectorAll('.category-content-card').forEach((el) => {
        el.style.opacity = '1';
        el.style.visibility = 'visible';
        el.style.transform = 'none';
      });
      return undefined;
    }

    const ctx = gsap.context(() => {
      const introCards = main.querySelectorAll('.category-content-card');
      if (introCards.length) {
        gsap.fromTo(
          introCards,
          { y: 20, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.68,
            stagger: 0.1,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: introCards[0].parentElement || introCards[0],
              start: 'top 92%',
              toggleActions: 'play none none none',
            },
          },
        );
      }
    }, shellRef);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [motionKey, editorialKey]);

  /* 3. Home-parity FooterEditorialBand staggered reveal + dynamic ResizeObserver sync */
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      main.querySelectorAll('.footer-feature-card').forEach((el) => {
        el.style.opacity = '1';
        el.style.visibility = 'visible';
        el.style.transform = 'none';
      });
      return undefined;
    }

    const ctx = gsap.context(() => {
      const showcaseBand = main.querySelector('.footer-showcase-band');
      const footerCards = main.querySelectorAll('.footer-feature-card');
      if (showcaseBand && footerCards.length) {
        gsap.fromTo(
          footerCards,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.1,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: showcaseBand,
              start: 'top 94%',
              toggleActions: 'play none none none',
            },
          },
        );
      }
    }, shellRef);

    ScrollTrigger.refresh();

    /* Keep ScrollTrigger trigger offsets calibrated as async phone grids expand/filter */
    let rafId = null;
    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          rafId = null;
        });
      });
      observer.observe(main);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      ctx.revert();
    };
  }, [motionKey, footerFeatureCount]);

  return (
    <div ref={shellRef} className={`storefront-shell ${className}`.trim()} style={style}>
      <ScrollProgressLine />
      <div className="film-grain" aria-hidden="true" />
      <SiteNav action={navAction} />

      <main ref={mainRef} id="main-content" className="main-content storefront-main">
        {children}
        <FooterEditorialBand
          features={footerFeatures}
          title={footerCopy.showcase_title}
          subtitle={footerCopy.showcase_subtitle}
        />
      </main>

      <HomeFooter settings={siteSettings} showFeatures={false} fixedReveal />
      {overlay}
    </div>
  );
}
