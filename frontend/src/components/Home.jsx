import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import logoImg from '/media/logo.png';
import logo2Img from '/media/logo_2_bg_fornav.png';

import LiveCategories from './sections/LiveCategories';
import HomeFooter, { FooterEditorialBand } from './home/HomeFooter';
import HeroActions from './common/HeroActions';
import {
  buildSidebarLinks,
  CustomCursor,
  HomeNavbar,
  HomeSidebar,
  Preloader,
  SectionDots,
} from './home/HomeChrome';
import LazyVideo from './LazyVideo';
import { categoryHref, searchHref } from '../lib/api';

import { useDocumentHead, websiteJsonLd } from '../lib/head';
import { navigate, scrollToHashElement } from '../lib/router';
import { useApi } from '../lib/useApi';
import { iconFor } from '../lib/icons';
import { warmMediaAssets } from '../lib/mediaPreloader';
import { primeSiteSettings } from '../lib/useSiteSettings';

gsap.registerPlugin(ScrollTrigger);

/* In-memory SPA state: plays the RMDU logo preloader flight on cold entry or
 * browser reload (`F5`), while instant Back navigation within the same
 * session skips the curtain cleanly at 0 ms. */
let hasCompletedHomeIntro = false;

export default function Home() {
  /* ── Refs ── */
  const preloaderRef = useRef(null);
  const preloaderCurtainRef = useRef(null);
  const preloaderLogoRef = useRef(null);
  const preloaderBarRef = useRef(null);
  const preloaderTagRef = useRef(null);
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

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
  const footerCopy = siteSettings.footer || {};
  const categories = home?.categories || [];
  const hasHomeData = Boolean(home);

  /* Re-align `#section` deep-links after async home content expands the page height. */
  useEffect(() => {
    if (!hasHomeData) return undefined;
    const hash = window.location.hash;
    if (!hash || !/^#[A-Za-z0-9_-]+$/.test(hash)) return undefined;
    const rafId = requestAnimationFrame(() => {
      scrollToHashElement(hash, 'auto');
    });
    return () => cancelAnimationFrame(rafId);
  }, [hasHomeData]);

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

  useEffect(() => {
    /* ══════════════════════════════════════════════════════════
       PRELOADER → NAVBAR LOGO TRANSITION
       ══════════════════════════════════════════════════════════ */
    const preloader = preloaderRef.current;
    const preloaderCurtain = preloaderCurtainRef.current;
    const preloaderLogo = preloaderLogoRef.current;
    const preloaderBar = preloaderBarRef.current;
    const preloaderTag = preloaderTagRef.current;
    const header = headerRef.current;
    const navLogoImg = navLogoImgRef.current;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasSectionHash = /^#[A-Za-z0-9_-]+$/.test(window.location.hash || '');
    let introFallbackTimer = null;
    let introStartRafId = null;
    let activeIntroTL = null;
    let activeFlyTL = null;
    let activeHeroTL = null;
    let isFlyStarting = false;

    if (hasCompletedHomeIntro || reducedMotion || hasSectionHash) {
      if (hasSectionHash) hasCompletedHomeIntro = true;
      if (preloader) {
        preloader.style.display = 'none';
        preloader.style.pointerEvents = 'none';
      }
      if (header) {
        header.style.opacity = '1';
        header.classList.add('visible');
      }
      if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
      queueMicrotask(() =>
        document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: true } })),
      );
    } else {
      const scheduleWatchdogs = () => {
        if (header) {
          const checkHeaderWatchdog = () => {
            if (hasCompletedHomeIntro) return;
            if (isFlyStarting || activeIntroTL?.isActive() || activeFlyTL?.isActive()) {
              introFallbackTimer = setTimeout(checkHeaderWatchdog, 1500);
              return;
            }
            if (preloader) {
              preloader.style.display = 'none';
              preloader.style.pointerEvents = 'none';
            }
            header.style.opacity = '1';
            header.classList.add('visible');
            if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
          };
          introFallbackTimer = setTimeout(checkHeaderWatchdog, 6000);
        }
      };

      if (preloader && preloaderCurtain && preloaderLogo && preloaderBar && navLogoImg && header) {
        const heroRevealTargets = [
          '.hero-subtitle',
          '.hero-title',
          '.hero-description',
          '.hero-content .hero-actions',
          '.scroll-indicator',
        ];
        gsap.set(header, { opacity: 0 });
        gsap.set(heroRevealTargets, { opacity: 0 });
        /* Keep an already-painted SSR boot logo visible so React mount never flickers it out. */
        const logoAlreadyPainted = Boolean(preloaderLogo.complete && preloaderLogo.naturalWidth > 0);
        gsap.set(preloaderLogo, {
          scale: logoAlreadyPainted ? 1 : 0.92,
          y: 0,
          opacity: logoAlreadyPainted ? 1 : 0,
          force3D: true,
        });
        gsap.set(preloaderBar, {
          scaleX: 0,
          opacity: 0,
          transformOrigin: '50% 50%',
          force3D: true,
        });
        if (preloaderTag) {
          gsap.set(preloaderTag, {
            y: 10,
            opacity: 0,
            force3D: true,
          });
        }

        scheduleWatchdogs();

        introStartRafId = requestAnimationFrame(() => {
          activeIntroTL = gsap.timeline();

          activeIntroTL
            .to(preloaderLogo, {
              scale: 1,
              y: 0,
              opacity: 1,
              duration: logoAlreadyPainted ? 0.35 : 0.65,
              ease: 'power3.out',
              force3D: true,
            })
            .to(
              preloaderBar,
              {
                scaleX: 1,
                opacity: 0.9,
                duration: 0.58,
                ease: 'power2.out',
                force3D: true,
              },
              logoAlreadyPainted ? '<' : '-=0.40',
            );

          if (preloaderTag) {
            activeIntroTL.to(
              preloaderTag,
              {
                y: 0,
                opacity: 1,
                duration: 0.58,
                ease: 'power2.out',
                force3D: true,
              },
              '<+=0.08',
            );
          }

          activeIntroTL.to({}, { duration: 0.45 });

          activeIntroTL.add(() => {
            isFlyStarting = true;
            const navRect = navLogoImg.getBoundingClientRect();
            const preloaderRect = preloaderLogo.getBoundingClientRect();
            const deltaX =
              navRect.left + navRect.width / 2 - (preloaderRect.left + preloaderRect.width / 2);
            const deltaY =
              navRect.top + navRect.height / 2 - (preloaderRect.top + preloaderRect.height / 2);
            const targetScale =
              preloaderRect.height > 0 ? navRect.height / preloaderRect.height : 1;

            activeFlyTL = gsap.timeline({
              onStart: () => {
                isFlyStarting = false;
              },
            });

            activeFlyTL
              .to(preloaderBar, {
                opacity: 0,
                y: -8,
                scaleX: 0.72,
                duration: 0.28,
                ease: 'power2.inOut',
                force3D: true,
              });

            if (preloaderTag) {
              activeFlyTL.to(
                preloaderTag,
                {
                  opacity: 0,
                  y: -8,
                  duration: 0.28,
                  ease: 'power2.inOut',
                  force3D: true,
                },
                '<+=0.04',
              );
            }

            activeFlyTL.to(
              preloaderLogo,
              {
                x: deltaX,
                y: deltaY,
                scale: targetScale,
                duration: 0.95,
                ease: 'expo.inOut',
                force3D: true,
              },
              '-=0.10',
            )
              .to(
                preloaderCurtain,
                {
                  opacity: 0,
                  duration: 0.82,
                  ease: 'power2.inOut',
                  force3D: true,
                },
                '-=0.72',
              )
              .add(() => {
                hasCompletedHomeIntro = true;
                if (introFallbackTimer) {
                  clearTimeout(introFallbackTimer);
                  introFallbackTimer = null;
                }
                header.classList.add('visible');
                preloader.style.pointerEvents = 'none';
                if (sectionDotsRef.current) {
                  sectionDotsRef.current.classList.add('visible');
                }
              }, '-=0.10')
              .fromTo(
                header,
                { opacity: 0 },
                { opacity: 1, duration: 0.48, ease: 'power2.out' },
                '<',
              )
              .to(
                preloaderLogo,
                {
                  opacity: 0,
                  duration: 0.22,
                  ease: 'power1.out',
                },
                '<+=0.08',
              )
              .add(() => {
                isFlyStarting = false;
                preloader.style.display = 'none';
                if (fallbackTimer) clearTimeout(fallbackTimer);
                document.dispatchEvent(new CustomEvent('intro-start', { detail: { instant: false } }));
              });
          });
        });
      } else if (header) {
        hasCompletedHomeIntro = true;
        header.style.opacity = '1';
        header.classList.add('visible');
        if (sectionDotsRef.current) sectionDotsRef.current.classList.add('visible');
      }
    }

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

    /* ── Hero Intro Animations — unhurried editorial entrance ── */
    let introPlayed = false;
    const playIntro = (event) => {
      if (introPlayed) return;
      introPlayed = true;
      if (event?.detail?.instant || reducedMotion) {
        gsap.set(
          [
            '.hero-subtitle',
            '.hero-title',
            '.hero-description',
            '.hero-content .hero-actions',
            '.scroll-indicator',
          ],
          { clearProps: 'opacity,transform' },
        );
        return;
      }
      activeHeroTL = gsap.timeline();
      activeHeroTL
        .fromTo('.hero-subtitle', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.82, ease: 'power3.out' })
        .fromTo('.hero-title', { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 1.0, ease: 'power3.out' }, '-=0.60')
        .fromTo('.hero-description', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.82, ease: 'power3.out' }, '-=0.66')
        .fromTo('.hero-content .hero-actions', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.80, ease: 'power3.out' }, '-=0.62')
        .fromTo('.scroll-indicator', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.70, ease: 'power2.out' }, '-=0.42');
    };
    document.addEventListener('intro-start', playIntro);
    let fallbackTimer = null;
    if (!hasCompletedHomeIntro && !reducedMotion) {
      const checkHeroWatchdog = () => {
        if (introPlayed) return;
        if (isFlyStarting || activeIntroTL?.isActive() || activeFlyTL?.isActive()) {
          fallbackTimer = setTimeout(checkHeroWatchdog, 1500);
          return;
        }
        playIntro();
      };
      fallbackTimer = setTimeout(checkHeroWatchdog, 6500);
    }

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
      if (introStartRafId) cancelAnimationFrame(introStartRafId);
      if (introFallbackTimer) clearTimeout(introFallbackTimer);
      activeIntroTL?.kill();
      activeFlyTL?.kill();
      activeHeroTL?.kill();
      document.removeEventListener('intro-start', playIntro);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', setActiveDotFromViewport);
      if (window.__rmduCursorCleanup) window.__rmduCursorCleanup();
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  /* ── Scroll Reveals & Footer Curtain Animation ──
   * Re-runs once async `site_settings` finishes loading so dynamically mounted
   * paragraphs (Section 2 "The Problem"), trust cards, CTAs, and footer cards
   * never stay stuck at `.reveal { opacity: 0 }`. */
  useEffect(() => {
    const spacerEl = document.querySelector('.footer-spacer');
    const visibleSpacer =
      spacerEl && window.getComputedStyle(spacerEl).display !== 'none' ? spacerEl : null;
    const showcaseTrigger = document.querySelector('.footer-showcase-band');

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal, .footer-feature-card').forEach((el) => {
        el.style.opacity = '1';
        el.style.visibility = 'visible';
        el.style.transform = 'none';
        el.style.filter = 'none';
      });
      const reducedTrigger = visibleSpacer || showcaseTrigger || document.getElementById('footer');
      if (reducedTrigger && typeof IntersectionObserver === 'function') {
        const observer = new IntersectionObserver(
          (entries) => {
            const visible = entries.some((entry) => entry.isIntersecting);
            sectionDotsRef.current?.classList.toggle('footer-active', visible);
          },
          { threshold: 0.05 },
        );
        observer.observe(reducedTrigger);
        return () => {
          observer.disconnect();
          sectionDotsRef.current?.classList.remove('footer-active');
        };
      }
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

      // Trigger the 3 editorial pillars cleanly as the foreground curtain closes,
      // and tuck the left section dots away while the footer spacer unveils `<footer>`.
      const footerFeatures = document.querySelectorAll('.footer-feature-card');
      const footerTrigger =
        visibleSpacer || showcaseTrigger || document.querySelector('.footer-features');
      if (footerTrigger) {
        ScrollTrigger.create({
          trigger: footerTrigger,
          start: 'top 95%',
          onEnter: () => sectionDotsRef.current?.classList.add('footer-active'),
          onLeaveBack: () => sectionDotsRef.current?.classList.remove('footer-active'),
        });
      }
      if (footerFeatures.length && (showcaseTrigger || footerTrigger)) {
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
              trigger: showcaseTrigger || footerTrigger,
              start: 'top 92%',
              toggleActions: 'play none none none',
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
    const section = document.getElementById('hero');
    if (section) section.scrollIntoView({ behavior: 'smooth' });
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
        curtainRef={preloaderCurtainRef}
        logoRef={preloaderLogoRef}
        barRef={preloaderBarRef}
        tagRef={preloaderTagRef}
        logoImg={logoImg}
        tagline={site.preloader_tagline}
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
        <section className="section hero-section" id="hero">
          <div className="hero-bg">
            <LazyVideo src={media.hero} className="section-video" priority continuous />
          </div>
          <div className="section-overlay hero-gradient"></div>

          <div className="hero-content">
            <p className="hero-subtitle">{heroCopy.eyebrow}</p>
            <h1 className="hero-title hero-title--live">{heroCopy.title}</h1>
            <p className="hero-description">{heroCopy.subtitle}</p>
            <HeroActions
              primaryHref={heroCopy.primary_cta?.href || '#problem'}
              primaryLabel={heroCopy.primary_cta?.label}
              quizLabel={heroCopy.quiz_cta_label}
            />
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

        <FooterEditorialBand
          features={footerCopy.features}
          title={footerCopy.showcase_title}
          subtitle={footerCopy.showcase_subtitle}
        />

      </main>

      <HomeFooter
        categories={categories}
        logoImg={logoImg}
        settings={siteSettings}
        waitForParent={homeLoading && !home}
        showFeatures={false}
        fixedReveal
      />
    </>
  );
}
