import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Sparkles } from 'lucide-react';

import logoImg from '/media/logo.png';
import logo2Img from '/media/logo_2_bg_fornav.png';

import LiveCategories from './sections/LiveCategories';
import HomeFooter from './home/HomeFooter';
import {
  AmbientWaves,
  buildSidebarLinks,
  CustomCursor,
  HomeNavbar,
  HomeSidebar,
  Preloader,
  SectionDots,
} from './home/HomeChrome';
import LazyVideo from './LazyVideo';
import { categoryHref, searchHref } from '../lib/api';

const AiMatchmakerModal = lazy(() => import('./quiz/AiMatchmakerModal'));
import { useDocumentHead, websiteJsonLd } from '../lib/head';
import { navigate } from '../lib/router';
import { useApi } from '../lib/useApi';
import { iconFor } from '../lib/icons';
import { warmMediaAssets } from '../lib/mediaPreloader';
import { primeSiteSettings } from '../lib/useSiteSettings';

gsap.registerPlugin(ScrollTrigger);

/* In-memory SPA state: plays full dual-target flight on cold entry or browser
 * reload (`F5`), while instant Back navigation within the same session skips
 * the curtain cleanly at 0 ms. */
let hasCompletedHomeIntro = false;

export default function Home() {
  /* ── Refs ── */
  const preloaderRef = useRef(null);
  const preloaderLogoRef = useRef(null);
  const preloaderBarRef = useRef(null);
  const preloaderTagRef = useRef(null);
  const preloaderPillarsRef = useRef(null);
  const preloaderSkipRef = useRef(null);
  const heroSectionRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroAmbientRef = useRef(null);
  const headerRef = useRef(null);
  const navLogoImgRef = useRef(null);
  const cursorDotRef = useRef(null);
  const cursorRingRef = useRef(null);
  const menuToggleRef = useRef(null);
  const navOverlayRef = useRef(null);
  const menuTextRef = useRef(null);
  const sectionDotsRef = useRef(null);
  const searchToggleRef = useRef(null);
  const searchPanelRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchAnimationRef = useRef(null);
  const bootIntroTLRef = useRef(null);
  const activeIntroTLRef = useRef(null);
  const introFlightStartedRef = useRef(false);

  const [replaySeq, setReplaySeq] = useState(0);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isQuizOpen, setIsQuizOpen] = useState(false);

  /* The home page renders only what `/site/home` returns: category tiles, their
   * members, featured devices and the hero/footer copy. Adding a row in SQL or
   * in the console therefore changes this page with no rebuild. */
  const { data: home, loading: homeLoading, error: homeError, refetch: reloadHome } = useApi('/site/home');
  const siteSettings = home?.settings || {};
  primeSiteSettings(home?.settings);
  /* Every string and video below is a `site_settings` row (Admin → Site
   * content); defaults live in backend/services/site_defaults.py. */
  const site = siteSettings.site || {};
  const media = siteSettings.media || {};
  const heroCopy = siteSettings.hero || {};
  const problem = siteSettings.problem || {};
  const collection = siteSettings.collection || {};
  const trust = siteSettings.trust || {};
  const offers = siteSettings.offers || {};
  const navCopy = siteSettings.nav || {};
  const categories = home?.categories || [];
  const hasHomeData = Boolean(home);
  const introTagline = heroCopy.title || site.preloader_tagline;

  /* Progressively warm every storefront video's WebP poster and seed the
   * Service Worker cache in the background without racing active `<video>` tags. */
  useEffect(() => {
    if (!home) return;
    const allVideos = [
      media.hero,
      media.problem,
      media.collection,
      media.trust,
      media.offers,
      media.search,
      ...categories.map((category) => category.hero_video_url),
    ].filter(Boolean);
    const extraImages = categories.map((category) => category.cover_image_url).filter(Boolean);
    warmMediaAssets(allVideos, { extraImages });
  }, [home]);

  /* Idle-prefetch the AI advisor overlay chunk (never AdminApp). */
  useEffect(() => {
    const loadAdvisor = () => {
      import('./advisor/AdvisorLauncher').catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(loadAdvisor, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(loadAdvisor, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  /* The shell is one document for every route, so the home page has to claim its
   * own title, description and structured data or a deep link inherits them. */
  useDocumentHead({
    title: site.name ? `${site.name} — ${site.tagline || ''}` : undefined,
    brandSuffix: false,
    description: site.description,
    path: '/',
    jsonLd: websiteJsonLd(site),
  });

  const finishIntroImmediately = useCallback(() => {
    if (bootIntroTLRef.current) {
      bootIntroTLRef.current.kill();
      bootIntroTLRef.current = null;
    }
    if (activeIntroTLRef.current) {
      activeIntroTLRef.current.kill();
      activeIntroTLRef.current = null;
    }
    hasCompletedHomeIntro = true;
    introFlightStartedRef.current = true;
    const preloader = preloaderRef.current;
    const header = headerRef.current;
    const heroSection = heroSectionRef.current;
    const heroTitle = heroTitleRef.current;
    if (heroSection) heroSection.classList.remove('hero-awaiting-flight');
    if (heroTitle) gsap.set(heroTitle, { clearProps: 'opacity,visibility,scale,transform' });
    gsap.set('.hero-bg', { clearProps: 'opacity,scale,transform' });
    if (preloader) {
      preloader.style.display = 'none';
      preloader.style.pointerEvents = 'none';
      gsap.set(preloader, { clearProps: 'opacity,backgroundColor' });
    }
    if (header) {
      header.classList.add('visible');
      gsap.set(header, { clearProps: 'opacity,visibility,transform' });
    }
    if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
    gsap.set(
      [
        preloaderLogoRef.current,
        preloaderTagRef.current,
        preloaderBarRef.current,
        preloaderPillarsRef.current,
        preloaderSkipRef.current,
      ].filter(Boolean),
      { clearProps: 'all' },
    );
    document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: true } }));
  }, []);

  const skipIntroSmoothly = useCallback(() => {
    if (hasCompletedHomeIntro) {
      finishIntroImmediately();
      return;
    }
    if (bootIntroTLRef.current) {
      bootIntroTLRef.current.kill();
      bootIntroTLRef.current = null;
    }
    if (activeIntroTLRef.current) {
      activeIntroTLRef.current.kill();
      activeIntroTLRef.current = null;
    }
    hasCompletedHomeIntro = true;
    introFlightStartedRef.current = true;

    const preloader = preloaderRef.current;
    const header = headerRef.current;
    const heroSection = heroSectionRef.current;
    const heroTitle = heroTitleRef.current;

    if (heroSection) {
      gsap.set(
        ['.hero-subtitle', '.hero-description', '.hero-content .btn-cta', '.hero-content .btn-quiz-hero', '.scroll-indicator'],
        { opacity: 0, y: 12, visibility: 'visible' },
      );
      if (heroTitle) {
        gsap.set(heroTitle, { opacity: 0, scale: 0.988, visibility: 'visible', force3D: true });
      }
      gsap.set('.hero-bg', { scale: 1.03, opacity: 0.55, force3D: true });
      heroSection.classList.remove('hero-awaiting-flight');
    }

    const skipTL = gsap.timeline({
      onComplete: () => {
        if (preloader) {
          preloader.style.display = 'none';
          gsap.set(preloader, { clearProps: 'opacity,backgroundColor' });
        }
        gsap.set('.hero-bg', { clearProps: 'opacity,scale' });
        if (heroTitle) gsap.set(heroTitle, { clearProps: 'opacity,visibility,scale' });
        if (header) gsap.set(header, { clearProps: 'opacity,visibility,transform' });
        gsap.set(
          [
            preloaderLogoRef.current,
            preloaderTagRef.current,
            preloaderBarRef.current,
            preloaderPillarsRef.current,
            preloaderSkipRef.current,
          ].filter(Boolean),
          { clearProps: 'all' },
        );
      },
    });

    if (preloader) {
      preloader.style.pointerEvents = 'none';
      const stageNodes = [
        preloaderLogoRef.current,
        preloaderTagRef.current,
        preloaderBarRef.current,
        preloaderPillarsRef.current,
        preloaderSkipRef.current,
      ].filter(Boolean);
      skipTL
        .to(stageNodes, { opacity: 0, y: -12, scale: 0.98, duration: 0.28, ease: 'power2.inOut', force3D: true }, 0)
        .to(preloader, { opacity: 0, duration: 0.38, ease: 'power3.inOut' }, 0.04);
    }

    if (heroSection) {
      skipTL.to('.hero-bg', { scale: 1, opacity: 1, duration: 0.65, ease: 'power3.out', force3D: true }, 0.06);
      if (heroTitle) {
        skipTL.to(heroTitle, { opacity: 1, scale: 1, duration: 0.44, ease: 'power3.out', force3D: true }, 0.14);
      }
    }

    if (header) {
      header.classList.add('visible');
      skipTL.fromTo(
        header,
        { autoAlpha: 0, y: -6 },
        { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power3.out', force3D: true },
        0.16,
      );
    }

    if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
    skipTL.add(() => {
      document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: false } }));
    }, 0.22);
  }, [finishIntroImmediately]);

  useEffect(() => {
    /* ══════════════════════════════════════════════════════════
       STAGE 1 & CHROME SETUP: LOGO + SHELL REVEAL, ESC SKIP & AMBIENCE
       ══════════════════════════════════════════════════════════ */
    const preloader = preloaderRef.current;
    const preloaderLogo = preloaderLogoRef.current;
    const preloaderBar = preloaderBarRef.current;
    const header = headerRef.current;
    const heroSection = heroSectionRef.current;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (hasCompletedHomeIntro || reducedMotion) {
      if (reducedMotion) {
        finishIntroImmediately();
      } else {
        if (heroSection) heroSection.classList.remove('hero-awaiting-flight');
        if (preloader) {
          preloader.style.display = 'none';
          preloader.style.pointerEvents = 'none';
        }
        if (header) header.classList.add('visible');
        if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
        queueMicrotask(() =>
          document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: true } })),
        );
      }
    } else {
      introFlightStartedRef.current = false;
      gsap.set(
        [
          preloaderLogo,
          preloaderTagRef.current,
          preloaderBar,
          preloaderPillarsRef.current,
          preloaderSkipRef.current,
        ].filter(Boolean),
        { clearProps: 'all' },
      );
      if (heroSection) heroSection.classList.add('hero-awaiting-flight');
      if (header) {
        header.classList.remove('visible');
        gsap.set(header, { autoAlpha: 0 });
      }
      if (preloader) {
        preloader.style.display = 'flex';
        preloader.style.pointerEvents = 'auto';
        preloader.style.opacity = '1';
        preloader.style.backgroundColor = 'var(--bg-primary)';
      }
      if (preloaderLogo && preloaderBar) {
        const bootTL = gsap.timeline();
        bootIntroTLRef.current = bootTL;
        bootTL
          .fromTo(
            preloaderLogo,
            { scale: 0.9, y: 6, opacity: 0, force3D: true },
            { scale: 1, y: 0, opacity: 1, duration: 0.52, ease: 'power3.out', force3D: true },
          )
          .fromTo(
            preloaderBar,
            { scaleX: 0, opacity: 0 },
            { scaleX: 1, opacity: 1, duration: 0.38, ease: 'power2.out' },
            '-=0.3',
          );
      }
    }

    const onIntroEsc = (event) => {
      if (event.key === 'Escape' && !hasCompletedHomeIntro) {
        skipIntroSmoothly();
      }
    };
    document.addEventListener('keydown', onIntroEsc);

    const watchdogTimer = hasCompletedHomeIntro || reducedMotion
      ? null
      : setTimeout(() => {
          if (!hasCompletedHomeIntro) finishIntroImmediately();
        }, 5500);

    /* ── Custom Cursor — RR Style with ring ── */
    const cursorDot = cursorDotRef.current;
    const cursorRing = cursorRingRef.current;
    let cursorAnimId;

    if (cursorDot && cursorRing && window.matchMedia('(pointer: fine)').matches) {
      let mouseX = window.innerWidth / 2;
      let mouseY = window.innerHeight / 2;
      let ringX = mouseX;
      let ringY = mouseY;
      const delay = 0.15;

      const onMouseMove = (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        cursorRing.classList.add('is-live');
        cursorDot.style.left = mouseX + 'px';
        cursorDot.style.top = mouseY + 'px';
      };
      window.addEventListener('mousemove', onMouseMove);

      const animateCursor = () => {
        ringX += (mouseX - ringX) * delay;
        ringY += (mouseY - ringY) * delay;
        cursorRing.style.left = ringX + 'px';
        cursorRing.style.top = ringY + 'px';
        cursorAnimId = requestAnimationFrame(animateCursor);
      };
      animateCursor();

      const handleEnter = () => {
        cursorRing.classList.add('hovered');
        cursorDot.style.opacity = '0';
      };
      const handleLeave = () => {
        cursorRing.classList.remove('hovered');
        cursorDot.style.opacity = '1';
      };

      const addHoverListeners = () => {
        document.querySelectorAll('a, button, .magnetic-btn, .section-dot, .menu-btn, .nav-left, .nav-center, .nav-right, .close-btn, .sidebar-menu a, .search-toggle, .nav-search-submit').forEach((el) => {
          el.addEventListener('mouseenter', handleEnter);
          el.addEventListener('mouseleave', handleLeave);
        });
      };
      addHoverListeners();
      const observer = new MutationObserver(addHoverListeners);
      observer.observe(document.body, { childList: true, subtree: true });

      const handleMouseLeaveWindow = () => {
        cursorDot.style.display = 'none';
        cursorRing.style.display = 'none';
      };
      const handleMouseEnterWindow = () => {
        cursorDot.style.display = 'block';
        cursorRing.style.display = 'flex';
      };
      document.addEventListener('mouseleave', handleMouseLeaveWindow);
      document.addEventListener('mouseenter', handleMouseEnterWindow);

      window.__rmduCursorCleanup = () => {
        window.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseleave', handleMouseLeaveWindow);
        document.removeEventListener('mouseenter', handleMouseEnterWindow);
        cancelAnimationFrame(cursorAnimId);
        observer.disconnect();
      };
    }

    /* ── Header Scroll Effect — RR shrink on scroll ── */
    const onScroll = () => {
      if (header) header.classList.toggle('scrolled', window.scrollY > 50);
    };
    if (header) {
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    /* ── Section Dots — Active state tracking (original 5-section rhythm) ── */
    const sectionIds = ['hero', 'problem', 'categories', 'trust', 'offers'];
    sectionIds.forEach((id, index) => {
      const section = document.getElementById(id);
      if (!section) return;
      ScrollTrigger.create({
        trigger: section,
        start: 'top 50%',
        end: 'bottom 50%',
        onEnter: () => {
          updateActiveDot(index);
        },
        onEnterBack: () => {
          updateActiveDot(index);
        }
      });
    });

    function updateActiveDot(activeIndex) {
      const dots = document.querySelectorAll('.rrmc-carousel-nav-item button');
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === activeIndex);
      });
    }

    const setActiveDotFromViewport = () => {
      const viewportCenter = window.innerHeight * 0.5;
      let matchedIndex = 0;

      sectionIds.forEach((id, index) => {
        const section = document.getElementById(id);
        if (!section) return;
        const rect = section.getBoundingClientRect();
        if (rect.top <= viewportCenter && rect.bottom >= viewportCenter) {
          matchedIndex = index;
        }
      });

      updateActiveDot(matchedIndex);
    };

    setTimeout(setActiveDotFromViewport, 0);
    window.addEventListener('resize', setActiveDotFromViewport);

    /* ── Subtle Ambient Wireframe Parallax on Desktop Pointer ── */
    let ambientCleanup;
    if (window.matchMedia('(pointer: fine)').matches && !reducedMotion) {
      let rafAmbient = null;
      let ax = 0;
      let ay = 0;
      const onAmbientMove = (event) => {
        ax = (event.clientX / window.innerWidth - 0.5) * 18;
        ay = (event.clientY / window.innerHeight - 0.5) * 12;
        if (rafAmbient !== null) return;
        rafAmbient = requestAnimationFrame(() => {
          rafAmbient = null;
          if (heroAmbientRef.current) {
            heroAmbientRef.current.style.setProperty('--drift-x', `${ax.toFixed(1)}px`);
            heroAmbientRef.current.style.setProperty('--drift-y', `${ay.toFixed(1)}px`);
          }
        });
      };
      window.addEventListener('mousemove', onAmbientMove, { passive: true });
      ambientCleanup = () => {
        window.removeEventListener('mousemove', onAmbientMove);
        if (rafAmbient !== null) cancelAnimationFrame(rafAmbient);
      };
    }

    /* ── Hero Intro Animations — crisp reveal around landed FLIP title ── */
    let introPlayed = false;
    const playIntro = (event) => {
      if (introPlayed) return;
      introPlayed = true;
      const instant = Boolean(event?.detail?.instant);
      if (instant) {
        gsap.set(['.hero-subtitle', '.hero-title', '.hero-description', '.hero-content .hero-actions', '.scroll-indicator'], {
          clearProps: 'opacity,visibility,transform,clipPath',
        });
        return;
      }
      const tl = gsap.timeline();
      tl.fromTo(
        '.hero-subtitle',
        { y: 12, opacity: 0, clipPath: 'inset(0 0 100% 0)', force3D: true },
        { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: 0.58, ease: 'power3.out', force3D: true, clearProps: 'clipPath,transform' },
      )
        .fromTo(
          '.hero-description',
          { y: 12, opacity: 0, force3D: true },
          { y: 0, opacity: 1, duration: 0.56, ease: 'power3.out', force3D: true, clearProps: 'transform' },
          '-=0.38',
        )
        .fromTo(
          '.hero-content .btn-cta, .hero-content .btn-quiz-hero',
          { y: 12, opacity: 0, force3D: true },
          { y: 0, opacity: 1, duration: 0.52, stagger: 0.08, ease: 'power3.out', force3D: true, clearProps: 'transform' },
          '-=0.36',
        )
        .fromTo(
          '.scroll-indicator',
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.48, ease: 'power2.out', clearProps: 'transform' },
          '-=0.3',
        );
    };
    document.addEventListener('intro-start', playIntro);

    /* ── Parallax Backgrounds (GPU-composited for silky video looping) ── */
    document.querySelectorAll('.hero-bg, .section-bg').forEach((bg) => {
      gsap.to(bg, {
        yPercent: 20,
        ease: 'none',
        force3D: true,
        scrollTrigger: {
          trigger: bg.parentElement,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      });
    });

    /* ── Cleanup ── */
    return () => {
      if (watchdogTimer) clearTimeout(watchdogTimer);
      if (!hasCompletedHomeIntro && bootIntroTLRef.current) {
        bootIntroTLRef.current.kill();
        bootIntroTLRef.current = null;
      }
      document.removeEventListener('keydown', onIntroEsc);
      document.removeEventListener('intro-start', playIntro);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', setActiveDotFromViewport);
      if (ambientCleanup) ambientCleanup();
      if (window.__rmduCursorCleanup) window.__rmduCursorCleanup();
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, [replaySeq, finishIntroImmediately, skipIntroSmoothly]);

  /* ── Stage 2 Synchronized FLIP Flight (Logo -> Navbar & Statement -> Hero Title) ── */
  useEffect(() => {
    if (hasCompletedHomeIntro || introFlightStartedRef.current || !hasHomeData || !introTagline) {
      return undefined;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishIntroImmediately();
      return undefined;
    }

    const preloader = preloaderRef.current;
    const preloaderLogo = preloaderLogoRef.current;
    const preloaderBar = preloaderBarRef.current;
    const preloaderTag = preloaderTagRef.current;
    const preloaderPillars = preloaderPillarsRef.current;
    const preloaderSkip = preloaderSkipRef.current;
    const heroSection = heroSectionRef.current;
    const heroTitle = heroTitleRef.current;
    const header = headerRef.current;
    const navLogoImg = navLogoImgRef.current;

    if (!preloader || !preloaderLogo || !preloaderTag || !header || !navLogoImg || !heroTitle) {
      finishIntroImmediately();
      return undefined;
    }

    introFlightStartedRef.current = true;
    const chars = preloaderTag.querySelectorAll('.intro-char');
    const pillars = preloaderPillars ? preloaderPillars.querySelectorAll('.preloader-pillar') : [];

    const stageTL = gsap.timeline();
    activeIntroTLRef.current = stageTL;

    stageTL
      .to(preloaderTag, { opacity: 1, y: 0, duration: 0.01 })
      .fromTo(
        chars,
        { yPercent: 38, opacity: 0, clipPath: 'inset(0 0 100% 0)', force3D: true },
        {
          yPercent: 0,
          opacity: 1,
          clipPath: 'inset(0 0 0% 0)',
          duration: 0.48,
          stagger: 0.012,
          ease: 'power3.out',
          force3D: true,
        },
        0.1,
      );

    if (pillars.length) {
      stageTL.fromTo(
        pillars,
        { y: 6, opacity: 0, force3D: true },
        { y: 0, opacity: 1, duration: 0.34, stagger: 0.055, ease: 'power2.out', force3D: true },
        '-=0.22',
      );
    }

    if (preloaderSkip) {
      stageTL.fromTo(
        preloaderSkip,
        { opacity: 0, y: 4 },
        { opacity: 0.86, y: 0, duration: 0.24, ease: 'power2.out' },
        '-=0.24',
      );
    }

    stageTL.to({}, { duration: 0.22 });

    const launchFlight = () => {
      if (hasCompletedHomeIntro) return;
      if (bootIntroTLRef.current) {
        bootIntroTLRef.current.kill();
        bootIntroTLRef.current = null;
      }
      gsap.set(preloaderLogo, { scale: 1, y: 0, opacity: 1, force3D: true });

      header.style.visibility = 'hidden';
      header.style.opacity = '1';
      const navLogoRect = navLogoImg.getBoundingClientRect();
      gsap.set(header, { autoAlpha: 0, y: -6 });

      const preLogoRect = preloaderLogo.getBoundingClientRect();
      const heroTitleRect = heroTitle.getBoundingClientRect();
      const preTitleRect = preloaderTag.getBoundingClientRect();

      const logoDX =
        navLogoRect.left + navLogoRect.width / 2 - (preLogoRect.left + preLogoRect.width / 2);
      const logoDY =
        navLogoRect.top + navLogoRect.height / 2 - (preLogoRect.top + preLogoRect.height / 2);
      const logoScale = preLogoRect.height > 0 ? navLogoRect.height / preLogoRect.height : 1;

      const hasHeroRect = heroTitleRect.width > 0 && preTitleRect.height > 0;
      const titleDX = hasHeroRect
        ? heroTitleRect.left + heroTitleRect.width / 2 - (preTitleRect.left + preTitleRect.width / 2)
        : 0;
      const titleDY = hasHeroRect
        ? heroTitleRect.top + heroTitleRect.height / 2 - (preTitleRect.top + preTitleRect.height / 2)
        : 0;
      /* Both nodes share one font, weight, line-height and line breaks, so vertical
       * cap-height ratio aligns them seamlessly without kerning-width drift. */
      const titleScale = hasHeroRect
        ? Math.min(heroTitleRect.height / preTitleRect.height, (heroTitleRect.width / preTitleRect.width) * 1.04)
        : 1;

      /* Pre-hide every hero element before removing `hero-awaiting-flight` so
       * nothing pops in prior to the synchronized landing handoff. */
      gsap.set(
        ['.hero-subtitle', '.hero-description', '.hero-content .btn-cta', '.hero-content .btn-quiz-hero', '.scroll-indicator'],
        { opacity: 0, y: 12, visibility: 'visible' },
      );
      gsap.set(heroTitle, { opacity: 0, scale: 1, visibility: 'visible', force3D: true });
      gsap.set('.hero-bg', { scale: 1.045, opacity: 0.35, force3D: true });
      if (heroSection) heroSection.classList.remove('hero-awaiting-flight');

      const flyTL = gsap.timeline();
      activeIntroTLRef.current = flyTL;

      flyTL
        .to(
          [preloaderBar, preloaderPillars, preloaderSkip].filter(Boolean),
          { opacity: 0, y: -8, duration: 0.28, stagger: 0.02, ease: 'power2.inOut', force3D: true },
          0,
        )
        .to(
          preloaderLogo,
          { x: logoDX, y: logoDY, scale: logoScale, duration: 1.04, ease: 'power4.inOut', force3D: true },
          0.02,
        )
        .to(
          preloaderTag,
          { x: titleDX, y: titleDY, scale: titleScale, duration: 1.04, ease: 'power4.inOut', force3D: true },
          0.02,
        )
        .to(
          '.hero-bg',
          { scale: 1, opacity: 1, duration: 1.14, ease: 'power3.out', force3D: true },
          0.06,
        )
        .to(
          preloader,
          { backgroundColor: 'rgba(0, 0, 0, 0)', duration: 0.86, ease: 'power2.inOut' },
          0.08,
        )
        .add(() => {
          header.classList.add('visible');
          if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
          hasCompletedHomeIntro = true;
        }, 0.82)
        .to(
          header,
          { autoAlpha: 1, y: 0, duration: 0.36, ease: 'power3.out', force3D: true },
          0.82,
        )
        .to(
          heroTitle,
          { opacity: 1, duration: 0.24, ease: 'power2.inOut', force3D: true },
          0.86,
        )
        .to(
          [preloaderLogo, preloaderTag],
          { opacity: 0, duration: 0.22, ease: 'power2.inOut', force3D: true },
          0.86,
        )
        .add(() => {
          document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: false } }));
        }, 0.9)
        .add(() => {
          preloader.style.display = 'none';
          preloader.style.pointerEvents = 'none';
          gsap.set(preloader, { clearProps: 'opacity,backgroundColor' });
          gsap.set('.hero-bg', { clearProps: 'opacity,scale' });
          gsap.set(heroTitle, { clearProps: 'opacity,visibility,scale' });
          gsap.set(header, { clearProps: 'opacity,visibility,transform' });
          gsap.set(
            [preloaderLogo, preloaderTag, preloaderBar, preloaderPillars, preloaderSkip].filter(Boolean),
            { clearProps: 'all' },
          );
          activeIntroTLRef.current = null;
        }, 1.2);
    };

    let cancelled = false;
    let fontCap = null;
    stageTL.add(() => {
      const fontsReady = document.fonts?.ready;
      if (!fontsReady || typeof fontsReady.then !== 'function') {
        if (!cancelled) launchFlight();
        return;
      }
      let launched = false;
      const runOnce = () => {
        if (launched || cancelled) return;
        launched = true;
        launchFlight();
      };
      fontCap = setTimeout(runOnce, 180);
      fontsReady.then(() => {
        if (fontCap) clearTimeout(fontCap);
        runOnce();
      }).catch(() => {
        if (fontCap) clearTimeout(fontCap);
        runOnce();
      });
    });

    return () => {
      cancelled = true;
      if (fontCap) clearTimeout(fontCap);
      if (!hasCompletedHomeIntro) {
        if (activeIntroTLRef.current) {
          activeIntroTLRef.current.kill();
          activeIntroTLRef.current = null;
        }
        introFlightStartedRef.current = false;
      }
    };
  }, [hasHomeData, replaySeq, introTagline, finishIntroImmediately]);

  /* ── Scroll Reveals & Footer Curtain Animation ──
   * Re-runs once async `site_settings` finishes loading so dynamically mounted
   * paragraphs (Section 2 "The Problem"), trust cards, CTAs, and footer cards
   * never stay stuck at `.reveal { opacity: 0 }`. */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal, .footer-feature-card').forEach((el) => {
        el.style.opacity = '1';
        el.style.visibility = 'visible';
        el.style.transform = 'none';
        el.style.filter = 'none';
      });
      return undefined;
    }

    const ctx = gsap.context(() => {
      document.querySelectorAll('.reveal').forEach((el) => {
        const delayClass = Array.from(el.classList).find((cls) => cls.startsWith('reveal-delay-'));
        const delayIndex = delayClass ? Number(delayClass.replace('reveal-delay-', '')) || 0 : 0;
        const revealDelay = Math.min(delayIndex * 0.055, 0.24);

        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 18 },
          {
            scrollTrigger: {
              trigger: el,
              start: 'top 94%',
              toggleActions: 'play none none none',
            },
            y: 0,
            autoAlpha: 1,
            delay: revealDelay,
            duration: 0.62,
            ease: 'power3.out',
          },
        );
      });

      document.querySelectorAll('.trust-number').forEach((el) => {
        const target = parseInt(el.dataset.target, 10);
        const format = el.dataset.format || '';
        const obj = { val: 0 };
        gsap.to(obj, {
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            toggleActions: 'play none none none',
          },
          val: target,
          duration: 2,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = Math.floor(obj.val) + format;
          },
        });
      });

      // Trigger footer card stagger from `.footer-spacer` when present so the
      // cards glide in precisely as the page curtain unveils the fixed footer,
      // and tuck the left section dots away while the footer is open.
      const footerFeatures = document.querySelectorAll('.footer-feature-card');
      const footerTrigger =
        document.querySelector('.footer-spacer') || document.querySelector('.footer-features');
      if (footerTrigger) {
        ScrollTrigger.create({
          trigger: footerTrigger,
          start: 'top 95%',
          onEnter: () => sectionDotsRef.current?.classList.add('footer-active'),
          onLeaveBack: () => sectionDotsRef.current?.classList.remove('footer-active'),
        });
      }
      if (footerFeatures.length && footerTrigger) {
        gsap.fromTo(
          footerFeatures,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: footerTrigger,
              start: 'top 97%',
              toggleActions: 'play none none reverse',
            },
          },
        );
      }
      return () => {
        sectionDotsRef.current?.classList.remove('footer-active');
      };
    });

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [hasHomeData]);

  /* ── Menu Toggle Handler ── */
  const handleMenuToggle = () => {
    setIsMenuOpen((prev) => !prev);
  };

  const handleSearchToggle = () => {
    setIsSearchActive((prev) => !prev);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;
    navigate(searchHref(query));
    setIsSearchActive(false);
  };

  useEffect(() => {
    if (isMenuOpen) {
      setIsSearchActive(false);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  useEffect(() => {
    const panel = searchPanelRef.current;
    if (!panel) return;

    const form = panel.querySelector('.nav-search-form');
    const input = panel.querySelector('.nav-search-input');
    const submit = panel.querySelector('.nav-search-submit');

    if (searchAnimationRef.current) {
      searchAnimationRef.current.kill();
      searchAnimationRef.current = null;
    }

    if (isSearchActive) {
      const focusTimer = setTimeout(() => {
        if (searchInputRef.current) searchInputRef.current.focus();
      }, 260);

      const toggleRect = searchToggleRef.current?.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const startScaleX = toggleRect && panelRect.width ? Math.max(0.32, toggleRect.width / panelRect.width) : 0.36;
      const startScaleY = toggleRect && panelRect.height ? Math.max(0.2, toggleRect.height / panelRect.height) : 0.24;
      const startX = toggleRect ? (toggleRect.right - panelRect.right) : 0;
      const startY = toggleRect ? (toggleRect.top - panelRect.top) : -18;

      gsap.set(panel, { pointerEvents: 'auto' });
      searchAnimationRef.current = gsap.timeline({ defaults: { ease: 'power3.out' } })
        .fromTo(panel,
          {
            autoAlpha: 0,
            x: startX,
            y: startY,
            scaleX: startScaleX,
            scaleY: startScaleY,
            rotationX: 7,
            filter: 'blur(2px)',
            clipPath: 'inset(0% 0% 100% 0%)'
          },
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            rotationX: 0,
            filter: 'blur(0px)',
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.78,
            ease: 'expo.out'
          }
        )
        .fromTo(form,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: 0.45 },
          '-=0.42'
        )
        .fromTo([input, submit],
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.07 },
          '-=0.28'
        );

      const handleOutsideClick = (event) => {
        const target = event.target;
        if (
          searchPanelRef.current &&
          searchToggleRef.current &&
          !searchPanelRef.current.contains(target) &&
          !searchToggleRef.current.contains(target)
        ) {
          setIsSearchActive(false);
        }
      };

      const handleEscape = (event) => {
        if (event.key === 'Escape') {
          setIsSearchActive(false);
        }
      };

      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('keydown', handleEscape);

      return () => {
        clearTimeout(focusTimer);
        document.removeEventListener('mousedown', handleOutsideClick);
        document.removeEventListener('keydown', handleEscape);
      };
    }

    searchAnimationRef.current = gsap.timeline()
      .to([submit, input], {
        autoAlpha: 0,
        y: 8,
        duration: 0.22,
        stagger: 0.03,
        ease: 'power2.in'
      })
      .to(form, {
        autoAlpha: 0,
        y: 8,
        duration: 0.2,
        ease: 'power2.in'
      }, '-=0.18')
      .to(panel, {
        x: searchToggleRef.current ? (searchToggleRef.current.getBoundingClientRect().right - panel.getBoundingClientRect().right) : 0,
        autoAlpha: 0,
        y: searchToggleRef.current ? (searchToggleRef.current.getBoundingClientRect().top - panel.getBoundingClientRect().top) : -14,
        scaleX: searchToggleRef.current ? Math.max(0.32, searchToggleRef.current.getBoundingClientRect().width / panel.getBoundingClientRect().width) : 0.36,
        scaleY: searchToggleRef.current ? Math.max(0.2, searchToggleRef.current.getBoundingClientRect().height / panel.getBoundingClientRect().height) : 0.24,
        rotationX: 6,
        filter: 'blur(1.5px)',
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 0.4,
        ease: 'power3.in',
        onComplete: () => gsap.set(panel, { pointerEvents: 'none' })
      }, '-=0.1');
  }, [isSearchActive]);

  /* ── Handlers ── */
  const scrollToHero = () => {
    if (window.scrollY > 40) {
      const section = document.getElementById('hero');
      if (section) section.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    hasCompletedHomeIntro = false;
    introFlightStartedRef.current = false;
    setReplaySeq((value) => value + 1);
  };

  /* Navigation is derived from the live categories + search catalog so the
   * drawer stays focused without storefront/redundant extra entries. */
  const menuLinks = buildSidebarLinks(categories);

  /* ── Section dot click handler (5 cinematic sections) ── */
  const sectionIds = ['hero', 'problem', 'categories', 'trust', 'offers'];
  const handleDotClick = (index) => {
    const section = document.getElementById(sectionIds[index]);
    if (section) section.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      {/* Film Grain */}
      <div className="film-grain" aria-hidden="true"></div>

      {/* ═══ Preloader ═══ */}
      <Preloader
        containerRef={preloaderRef}
        logoRef={preloaderLogoRef}
        barRef={preloaderBarRef}
        tagRef={preloaderTagRef}
        pillarsRef={preloaderPillarsRef}
        skipRef={preloaderSkipRef}
        logoImg={logoImg}
        tagline={introTagline}
        onSkip={skipIntroSmoothly}
      />

      <CustomCursor dotRef={cursorDotRef} ringRef={cursorRingRef} />

      <SectionDots containerRef={sectionDotsRef} sections={sectionIds} onSelect={handleDotClick} />

      <HomeNavbar
        headerRef={headerRef}
        menuTextRef={menuTextRef}
        navLogoImgRef={navLogoImgRef}
        searchToggleRef={searchToggleRef}
        searchPanelRef={searchPanelRef}
        searchInputRef={searchInputRef}
        logoImg={logoImg}
        logo2Img={logo2Img}
        isMenuOpen={isMenuOpen}
        isSearchActive={isSearchActive}
        searchQuery={searchQuery}
        onMenuToggle={handleMenuToggle}
        onSearchToggle={handleSearchToggle}
        onSearchSubmit={handleSearchSubmit}
        onQueryChange={setSearchQuery}
        onHome={scrollToHero}
      />

      <HomeSidebar
        isMenuOpen={isMenuOpen}
        onToggle={handleMenuToggle}
        links={menuLinks}
        note={navCopy.drawer_note}
      />

      {/* ═══ Main Content ═══ */}
      <main id="main-content" className="main-content">

        {/* ─── SECTION 1: HERO ─── */}
        <section className="section hero-section hero-awaiting-flight" id="hero" ref={heroSectionRef}>
          <div className="hero-bg">
            <LazyVideo src={media.hero} className="section-video" priority continuous />
          </div>
          <AmbientWaves className="hero-ambient" svgRef={heroAmbientRef} />
          <div className="section-overlay hero-gradient"></div>

          <div className="hero-content">
            <p className="hero-subtitle">{heroCopy.eyebrow}</p>
            <h1 className="hero-title hero-title--live" ref={heroTitleRef}>{heroCopy.title}</h1>
            <p className="hero-description">{heroCopy.subtitle}</p>
            <div className="hero-actions">
              {heroCopy.primary_cta?.label ? (
                <a href={heroCopy.primary_cta.href || '#problem'} className="btn-cta magnetic-btn">
                  {heroCopy.primary_cta.label} <span className="arrow">→</span>
                </a>
              ) : null}
              {heroCopy.quiz_cta_label ? (
                <button
                  type="button"
                  onClick={() => setIsQuizOpen(true)}
                  className="btn-quiz-hero"
                >
                  <Sparkles size={14} className="inline-block mr-1.5" /> {heroCopy.quiz_cta_label}
                </button>
              ) : null}
            </div>
          </div>

          <div className="scroll-indicator" aria-hidden="true">
            <span>Scroll</span>
            <div className="scroll-line"></div>
          </div>
        </section>

        {/* ─── SECTION 2: THE PROBLEM ─── */}
        <section className="section" id="problem">
          <div className="section-bg">
            <LazyVideo src={media.problem} className="section-video" continuous />
          </div>
          <div className="section-overlay problem-scrim"></div>

          <div className="section-content text-left pl-lg problem-manifesto">
            <p className="section-label reveal">{problem.label}</p>
            <h2 className="section-title reveal reveal-delay-1">
              {problem.title}
              {problem.highlight ? (
                <>
                  <br />
                  <span className="highlight">{problem.highlight}</span>
                </>
              ) : null}
            </h2>
            <div className="divider-line reveal reveal-delay-2"></div>
            <div className="problem-paragraphs">
              {(Array.isArray(problem.paragraphs) ? problem.paragraphs : []).map((text, index) => (
                <p
                  key={index}
                  className={`section-description reveal reveal-delay-${Math.min(index + 3, 4)}${index ? ' mt-sm' : ''}`}
                >
                  {text}
                </p>
              ))}
            </div>
          </div>
        </section>

        {/* ─── SECTION 3: CATEGORIES ─── */}
        <section className="section section-categories" id="categories">
          <div className="section-bg">
            <LazyVideo src={media.collection} className="section-video" continuous />
          </div>
          <div className="section-overlay dark-gradient"></div>

          <div className="section-content full-width text-center">
            <p className="section-label reveal">{collection.label}</p>
            <h2 className="section-title reveal reveal-delay-1">{collection.title}</h2>
            <div className="title-underline reveal reveal-delay-1"></div>

            <LiveCategories
              categories={categories}
              loading={homeLoading}
              error={homeError}
              onRetry={reloadHome}
            />
          </div>
        </section>

        {/* ─── SECTION 4: TRUST ─── */}
        <section className="section" id="trust">
          <div className="section-bg">
            <LazyVideo src={media.trust} className="section-video" continuous />
          </div>
          <div className="section-overlay dark-gradient"></div>

          <div className="section-content text-center" style={{ margin: '0 auto' }}>
            <p className="section-label reveal">{trust.label}</p>
            <h2 className="section-title reveal reveal-delay-1">{trust.title}</h2>
            <div className="title-underline reveal reveal-delay-1"></div>

            <div className="trust-features">
              {(Array.isArray(trust.features) ? trust.features : []).map((feature, index) => {
                const Icon = iconFor(feature.icon);
                return (
                  <div
                    className={`trust-feature reveal reveal-delay-${Math.min(index + 2, 4)}`}
                    key={feature.title || index}
                  >
                    <span className="trust-feature-icon">
                      <Icon size={24} strokeWidth={1.25} />
                    </span>
                    <h4>{feature.title}</h4>
                    <p>{feature.body}</p>
                  </div>
                );
              })}
            </div>

            {trust.cta?.label ? (
              <div className="mt-lg reveal reveal-delay-4">
                <a href={trust.cta.href || '#categories'} className="btn-cta magnetic-btn">
                  {trust.cta.label} <span className="arrow">→</span>
                </a>
              </div>
            ) : null}
          </div>
        </section>

        {/* ─── SECTION 5: OFFERS ─── */}
        <section className="section" id="offers">
          <div className="section-bg">
            <LazyVideo src={media.offers} className="section-video" continuous />
          </div>
          <div className="section-overlay radial-gradient"></div>

          <div className="section-content text-center" style={{ margin: '0 auto' }}>
            <p className="section-label reveal">{offers.label}</p>
            <h2 className="section-title reveal reveal-delay-1">{offers.title}</h2>
            <div className="title-underline reveal reveal-delay-1"></div>
            <p className="section-description reveal reveal-delay-2" style={{ margin: '0 auto', textAlign: 'center' }}>
              {offers.description}
            </p>
            {offers.cta?.label ? (
              <div className="mt-lg reveal reveal-delay-3">
                {offers.cta.href ? (
                  <a href={offers.cta.href} className="btn-cta-outline magnetic-btn">
                    {offers.cta.label} <span className="arrow">→</span>
                  </a>
                ) : (
                  <button type="button" className="btn-cta-outline magnetic-btn" disabled>
                    {offers.cta.label} <span className="arrow">→</span>
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </section>

      </main>

      <HomeFooter
        categories={categories}
        logoImg={logoImg}
        settings={siteSettings}
        waitForParent={homeLoading && !home}
        fixedReveal
      />
      {isQuizOpen ? (
        <Suspense fallback={null}>
          <AiMatchmakerModal isOpen={isQuizOpen} onClose={() => setIsQuizOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
