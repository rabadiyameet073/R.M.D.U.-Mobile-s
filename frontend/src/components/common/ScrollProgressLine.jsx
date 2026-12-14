/**
 * ScrollProgressLine — 1px hairline obsidian-gold scroll telemetry indicator.
 *
 * Pure GPU `transform: scaleX(...)` inside `position: fixed; top: 0` (`0px` flow
 * height), auto-disabled under `prefers-reduced-motion: reduce`.
 */

import React, { useEffect, useRef } from 'react';

export default function ScrollProgressLine() {
  const barRef = useRef(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bar.style.display = 'none';
      return undefined;
    }

    let rafId = null;
    const sync = () => {
      rafId = null;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
      bar.style.opacity = ratio > 0.01 ? '1' : '0';
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(sync);
    };

    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return <div ref={barRef} className="lux-scroll-progress" aria-hidden="true" />;
}
