/**
 * Smooth, glitch-free background video.
 *
 * Modes:
 * - `continuous` (used across the Homepage sections & category tiles): once
 *   loaded it plays in a seamless loop, never pauses on scroll, and auto-resumes
 *   on tab visibility, loop wrap (`ended`), or transient decoder stalls so
 *   background motion stays fluid with zero freeze glitches.
 * - `priority`: the clip at the top of the page. It loads at once and alone; a
 *   `continuous` clip further down waits until it can play through (or until its
 *   own section is on screen), so the first video never shares the connection.
 * - default (subpages): visibility-gated with a generous `1200px` preload margin
 *   so off-screen videos decode ahead of arrival and play smoothly in view.
 *
 * Local `/media/*.mp4` clips automatically resolve their bundled WebP poster
 * (`/media/posters/<stem>.webp`) so frame 0 renders immediately with no black
 * flash while the video stream attaches.
 */

import React, { useEffect, useRef, useState } from 'react';

import { posterUrlForVideo, priorityMediaReady, whenPriorityMediaReady } from '../lib/mediaPreloader';
import RmduLoader from './common/RmduLoader';

/** Start decoding two screens early on non-continuous pages. */
const LOAD_MARGIN = '1200px 0px';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function LazyVideo({
  src,
  className,
  poster,
  priority = false,
  continuous = false,
  ...rest
}) {
  const videoRef = useRef(null);
  const attachedRef = useRef(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const resolvedPoster = poster || posterUrlForVideo(src) || undefined;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return undefined;

    let unmounted = false;
    let bufferTimer = null;
    const reduced = prefersReducedMotion();

    // Safari / mobile autoplay requires both properties and the DOM attribute.
    video.defaultMuted = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    if (priority) {
      video.setAttribute('fetchpriority', 'high');
    } else {
      video.removeAttribute('fetchpriority');
    }

    // Track whether this DOM node already has the exact clip attached so
    // React StrictMode double-effects never cause a visible reload flash.
    attachedRef.current = video.getAttribute('src') === src;

    const showBufferingAfterDelay = () => {
      if (unmounted || reduced) return;
      if (video.readyState >= 3) return;
      window.clearTimeout(bufferTimer);
      // Only reveal the orbital mark if buffering persists > 240ms so cached hits stay seamless.
      bufferTimer = window.setTimeout(() => {
        if (!unmounted && video.readyState < 3 && !document.hidden) {
          setIsBuffering(true);
        }
      }, 240);
    };

    const clearBuffering = () => {
      window.clearTimeout(bufferTimer);
      if (!unmounted) setIsBuffering(false);
    };

    const attach = () => {
      if (attachedRef.current) return;
      attachedRef.current = true;
      video.preload = reduced ? 'metadata' : 'auto';
      video.src = src;
      video.load();
      showBufferingAfterDelay();
    };

    const safePlay = () => {
      if (unmounted || reduced || !attachedRef.current) return;
      if (!video.paused && !video.ended) return;
      const played = video.play();
      if (played && typeof played.catch === 'function') played.catch(() => {});
    };

    // Wait for first decoded frame before playing to prevent initial stall;
    // also guard loop wraps, transient pauses, and tab switches.
    const onCanPlay = () => {
      clearBuffering();
      if (continuous || priority || inView) safePlay();
    };
    const onWaiting = () => {
      if (continuous || priority || inView) showBufferingAfterDelay();
    };
    const onPlaying = () => {
      clearBuffering();
    };
    const onEnded = () => {
      if (unmounted || reduced) return;
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata is ready.
      }
      safePlay();
    };
    const onPause = () => {
      clearBuffering();
      if (unmounted || reduced || document.hidden) return;
      if (continuous || inView) {
        // Defer one microtask so intentional pauses during unmount/route swap
        // never re-trigger playback.
        window.setTimeout(() => {
          if (!unmounted && !document.hidden && video.paused) safePlay();
        }, 60);
      }
    };
    const onVisibilityChange = () => {
      if (!document.hidden && (continuous || inView)) safePlay();
    };

    let inView = Boolean(priority || continuous);

    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('loadeddata', onCanPlay);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('seeking', onWaiting);
    video.addEventListener('error', clearBuffering);
    video.addEventListener('ended', onEnded);
    video.addEventListener('pause', onPause);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let observer = null;
    let screenObserver = null;
    if (priority || typeof IntersectionObserver !== 'function') {
      if (priority) video.addEventListener('canplaythrough', priorityMediaReady, { once: true });
      attach();
      safePlay();
    } else if (continuous) {
      const start = () => {
        if (unmounted) return;
        observer?.disconnect();
        screenObserver?.disconnect();
        attach();
        safePlay();
      };
      const whenSeen = (rootMargin, then) => {
        const watcher = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) then();
          },
          { rootMargin },
        );
        watcher.observe(video);
        return watcher;
      };
      observer = whenSeen(LOAD_MARGIN, () => whenPriorityMediaReady().then(start));
      // -1px: a section that only touches the screen's edge is not on it yet.
      screenObserver = whenSeen('-1px', start);
    }

    if (!continuous && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            if (entry.isIntersecting) {
              attach();
              safePlay();
            } else if (!priority) {
              clearBuffering();
              video.pause();
            }
          });
        },
        { rootMargin: LOAD_MARGIN },
      );
      observer.observe(video);
    }

    return () => {
      unmounted = true;
      window.clearTimeout(bufferTimer);
      observer?.disconnect();
      screenObserver?.disconnect();
      video.removeEventListener('canplaythrough', priorityMediaReady);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('loadeddata', onCanPlay);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('seeking', onWaiting);
      video.removeEventListener('error', clearBuffering);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('pause', onPause);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!continuous) video.pause();
    };
  }, [src, priority, continuous]);

  /* Decorative background video behind content. */
  return (
    <>
      <video
        ref={videoRef}
        className={className}
        poster={resolvedPoster}
        preload={priority ? 'auto' : 'none'}
        autoPlay={priority || continuous}
        loop
        muted
        playsInline
        disablePictureInPicture
        aria-hidden="true"
        {...rest}
      />
      {isBuffering ? <RmduLoader variant="media" size="sm" decorative /> : null}
    </>
  );
}
