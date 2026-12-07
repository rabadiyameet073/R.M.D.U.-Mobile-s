/**
 * Visibility-gated background video.
 *
 * The storefront used to mount five `<video autoPlay>` elements at once, so a
 * first visit queued ~28 MB of MP4 — hero, problem, categories, trust and the
 * offers clip — into the same connection and the only one on screen finished
 * last. This wrapper renders the identical `<video>` element, so layout,
 * `object-fit` and stacking are untouched, but it attaches `src` only when the
 * element is within one viewport of the visible area and releases the decoder
 * when it leaves.
 *
 * Two details keep it honest:
 * - `src` is set in an effect, because assigning it is what starts the request.
 * - a `play()` interrupted by `pause()` rejects with AbortError; that race is
 *   swallowed so scrolling never produces a console error.
 *
 * Caching is the transport's job (`public/_headers`, and the header plugin in
 * `vite.config.js`); this component only decides *when* a byte is requested.
 */

import React, { useEffect, useRef } from 'react';

import { posterUrlForVideo } from '../lib/mediaPreloader';

/** Start decoding two screens early so sections and cards are already on frame 0 on arrival. */
const LOAD_MARGIN = '1200px 0px';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function LazyVideo({ src, className, poster, priority = false, ...rest }) {
  const videoRef = useRef(null);
  const attachedRef = useRef(false);
  const resolvedPoster = poster || posterUrlForVideo(src) || undefined;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return undefined;

    /* A route change (one category page to the next) reuses this element, so
     * the attachment flag has to forget the previous clip. */
    attachedRef.current = false;
    video.muted = true;
    if (priority) {
      video.setAttribute('fetchpriority', 'high');
    } else {
      video.removeAttribute('fetchpriority');
    }

    const reduced = prefersReducedMotion();

    const attach = () => {
      if (attachedRef.current) return;
      attachedRef.current = true;
      /* Reduced motion still decodes one frame so the panel is not a black
       * hole, but metadata is all that is fetched for it. */
      video.preload = reduced ? 'metadata' : 'auto';
      video.src = src;
      video.load();
    };

    const start = () => {
      if (reduced || !attachedRef.current) return;
      const played = video.play();
      if (played && typeof played.catch === 'function') played.catch(() => {});
    };

    /* Above-the-fold clips skip the wait entirely; they are the first paint. */
    if (priority || typeof IntersectionObserver !== 'function') {
      attach();
      start();
    }

    if (typeof IntersectionObserver !== 'function') {
      return () => video.pause();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            attach();
            start();
          } else {
            video.pause();
          }
        });
      },
      { rootMargin: LOAD_MARGIN }
    );
    observer.observe(video);

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [src, priority]);

  /* Decorative by definition: every call site is a background behind content,
   * matching the `alt="" aria-hidden="true"` convention the image fallbacks
   * already use. A caller can still override it through the rest props. */
  return (
    <video
      ref={videoRef}
      className={className}
      poster={resolvedPoster}
      preload={priority ? 'auto' : 'none'}
      loop
      muted
      playsInline
      disablePictureInPicture
      aria-hidden="true"
      {...rest}
    />
  );
}
