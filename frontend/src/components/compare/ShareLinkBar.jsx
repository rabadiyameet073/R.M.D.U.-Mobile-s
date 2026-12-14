/**
 * Always-visible shareable query-parameter comparison link bar.
 *
 * Uses `copyTextReliably` (Clipboard API -> offscreen `execCommand('copy')`
 * fallback -> explicit select prompt) so Copy Link never silently fails in Brave
 * or strict browser security contexts.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Share2 } from 'lucide-react';

import { copyTextReliably } from '../../lib/api';

export default function ShareLinkBar({
  pathOrUrl = '',
  title = 'RMDU Mobiles Comparison',
  openHref = '',
  onBeforeNavigate = null,
}) {
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copied' | 'manual'
  const inputRef = useRef(null);

  const fullUrl =
    typeof window !== 'undefined' && pathOrUrl && pathOrUrl.startsWith('/')
      ? `${window.location.origin}${pathOrUrl}`
      : pathOrUrl;

  useEffect(() => {
    setCopyState('idle');
  }, [fullUrl]);

  if (!fullUrl) return null;

  const handleCopy = async () => {
    const ok = await copyTextReliably(fullUrl);
    if (ok) {
      setCopyState('copied');
      window.setTimeout(() => setCopyState((prev) => (prev === 'copied' ? 'idle' : prev)), 2600);
    } else {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyState('manual');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({ title, url: fullUrl });
    } catch {
      await handleCopy();
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="compare-share-strip" role="region" aria-label="Shareable comparison URL">
      <div className="compare-share-url-wrap">
        <span className="compare-share-label">
          <Link2 size={13} color="currentColor" aria-hidden="true" />
          <span>Share link</span>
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
          className={`compare-toolbar-btn ${copyState === 'copied' ? 'is-active' : ''}`}
          onClick={handleCopy}
        >
          {copyState === 'copied' ? (
            <Check size={13} color="currentColor" aria-hidden="true" />
          ) : (
            <Copy size={13} color="currentColor" aria-hidden="true" />
          )}
          <span>
            {copyState === 'copied' ? 'Copied' : copyState === 'manual' ? 'Press Ctrl+C' : 'Copy Link'}
          </span>
        </button>

        {canNativeShare ? (
          <button type="button" className="compare-toolbar-btn" onClick={handleNativeShare}>
            <Share2 size={13} color="currentColor" aria-hidden="true" />
            <span>Share</span>
          </button>
        ) : null}

        {openHref ? (
          <a
            href={openHref}
            onClick={() => onBeforeNavigate?.()}
            className="compare-open-page-link"
          >
            <span>Open full page</span>
            <ExternalLink size={12} color="currentColor" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
