/**
 * Shared GSAP scroll & filter stagger choreography for Category, Search, and
 * Device showcase grids.
 *
 * Uses `gsap.context()` + `clearProps: 'transform,opacity,visibility'` so cards
 * arrive in a fluid wave without fighting CSS hover states, changing box
 * sizes, or getting stuck invisible when filters/pages update.
 */

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function useLuxuryGridMotion(gridRef, signature) {
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !signature) return undefined;

    const cards = Array.from(grid.querySelectorAll('.lux-card, .phone-card'));
    if (!cards.length) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      cards.forEach((card) => {
        card.style.opacity = '1';
        card.style.visibility = 'visible';
        card.style.transform = 'none';
      });
      return undefined;
    }

    const ctx = gsap.context(() => {
      const visibleCards = [];
      const belowCards = [];
      const cutoff = window.innerHeight * 0.96;

      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        if (rect.bottom < 0) {
          gsap.set(card, { clearProps: 'transform,opacity,visibility' });
        } else if (rect.top < cutoff) {
          visibleCards.push(card);
        } else {
          belowCards.push(card);
        }
      });

      if (visibleCards.length) {
        gsap.fromTo(
          visibleCards,
          { autoAlpha: 0, y: 22, scale: 0.986 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.78,
            stagger: { amount: 0.32, from: 'start' },
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform,opacity,visibility',
          },
        );
      }

      if (belowCards.length) {
        gsap.set(belowCards, { autoAlpha: 0, y: 24, scale: 0.986 });
        ScrollTrigger.batch(belowCards, {
          start: 'top 95%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.78,
              stagger: { each: 0.06, from: 'start' },
              ease: 'power3.out',
              force3D: true,
              clearProps: 'transform,opacity,visibility',
            });
          },
        });
      }
    }, gridRef);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [gridRef, signature]);
}
