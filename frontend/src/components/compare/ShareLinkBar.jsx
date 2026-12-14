/**
 * Luxury shareable query-parameter comparison ribbon.
 *
 * Exposes one reliable `[ Share ]` action (copying reliably across strict
 * browsers like Brave, with optional native OS share sheet on touch devices)
 * and one optional `[ Open in New Page ]` action inside overlays — avoiding
 * duplicate share/copy clutter.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, Link2, Share2 } from 'lucide-react';

import { copyTextReliably } from '../../lib/api';

export default function ShareLinkBar({
  pathOrUrl = '',
  title = 'RMDU Mobiles Comparison',
  openHref = '',
}) {
  const [shareState, setShareState] = useState('idle'); // 'idle' | 'copied' | 'shared' | 'manual'
  const inputRef = useRef(null);

  const fullUrl =
    typeof window !== 'undefined' && pathOrUrl && pathOrUrl.startsWith('/')
      ? `${window.location.origin}${pathOrUrl}`
      : pathOrUrl;

  useEffect(() => {
    setShareState('idle');
  }, [fullUrl]);

  if (!fullUrl) return null;

  const markStatus = (next) => {
    setShareState(next);
    if (next === 'copied' || next === 'shared') {
      window.setTimeout(() => {
        setShareState((prev) => (prev === next ? 'idle' : prev));
      }, 2600);
    }
  };

  const handleShare = async () => {
    const isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (
      isTouch &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({ title, url: fullUrl });
        markStatus('shared');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    const ok = await copyTextReliably(fullUrl);
    if (ok) {
      markStatus('copied');
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
      markStatus('manual');
    }
  };

  const statusText =
    shareState === 'copied'
      ? 'Link Copied'
      : shareState === 'shared'
        ? 'Shared'
        : shareState === 'manual'
          ? 'Press Ctrl+C'
          : 'Share';

  return (
    <div className="compare-share-strip" role="region" aria-label="Shareable comparison URL">
      <div className="compare-share-url-wrap">
        <span className="compare-share-label">
          <Link2 size={13} color="currentColor" aria-hidden="true" />
          <span>Share Link</span>
        </span>
        <input
          ref={inputRef}
          type="text"
          readOnly
          value={fullUrl}
          aria-label="Shareable comparison URL"
          className="compare-share-input"
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.target.select()}
        />
      </div>

      <div className="compare-share-actions">
        <button
          type="button"
          className={`compare-toolbar-btn ${
            shareState === 'copied' || shareState === 'shared' ? 'is-active' : ''
          }`}
          onClick={handleShare}
        >
          {shareState === 'copied' || shareState === 'shared' ? (
            <Check size={13} color="currentColor" aria-hidden="true" />
          ) : (
            <Share2 size={13} color="currentColor" aria-hidden="true" />
          )}
          <span>{statusText}</span>
        </button>

        {openHref ? (
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            className="compare-open-page-link"
          >
            <span>Open in New Page</span>
            <ExternalLink size={12} color="currentColor" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
