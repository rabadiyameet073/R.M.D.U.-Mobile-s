import React, { useEffect, useState } from 'react';
import { useCompare } from '../../lib/useCompare';
import { formatPrice } from '../../lib/api';
import { useAnimatedPresence } from '../../lib/useAnimatedPresence';

export default function ComparisonDrawer() {
  const { pinned, unpinDevice, clearPinned, openCompareModal, notice } = useCompare();
  const [lastPinned, setLastPinned] = useState(pinned);
  const [lastNotice, setLastNotice] = useState(notice);

  useEffect(() => {
    if (pinned.length > 0) setLastPinned(pinned);
  }, [pinned]);

  useEffect(() => {
    if (notice) setLastNotice(notice);
  }, [notice]);

  const trayPresence = useAnimatedPresence(pinned.length > 0, 260);
  const noticePresence = useAnimatedPresence(Boolean(notice), 220);

  useEffect(() => {
    document.body.classList.toggle('has-compare-tray', pinned.length > 0);
    return () => {
      document.body.classList.remove('has-compare-tray');
    };
  }, [pinned.length]);

  const visiblePinned = pinned.length > 0 ? pinned : lastPinned;
  const visibleNotice = notice || lastNotice;

  if (!trayPresence.rendered && !noticePresence.rendered) return null;

  return (
    <>
      {noticePresence.rendered && visibleNotice && (
        <aside
          className={`compare-tray-notice${noticePresence.isClosing ? ' is-closing' : ''} tw-overlay fixed top-20 left-1/2 -translate-x-1/2 z-[9995] max-w-[calc(100vw-32px)] text-center bg-[#141415]/95 text-[#f4f1ea] border border-[#c9a96e]/40 px-5 py-3 backdrop-blur-xl text-base flex items-center justify-center gap-2.5`}
          role="status"
          aria-live="polite"
        >
          {visibleNotice}
        </aside>
      )}

      {trayPresence.rendered && visiblePinned.length > 0 && (
        <div
          className={`compare-tray-bar${trayPresence.isClosing ? ' is-closing' : ''} tw-overlay fixed bottom-0 left-0 right-0 z-40 bg-[#141415]/95 border-t border-white/10 backdrop-blur-2xl px-4 py-3 sm:px-14`}
          role="region"
          aria-label="Smartphone Comparison Tray"
        >
          <div className="max-w-[1328px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Pinned devices list */}
            <div className="flex items-center gap-3 overflow-x-auto w-full sm:w-auto py-1">
              <span className="text-base text-white/80 shrink-0">
                Compare ({pinned.length}/4)
              </span>
              <div className="flex items-center gap-2">
                {visiblePinned.map((device, index) => (
                  <div
                    key={device.id || device.slug}
                    className="compare-tray-pill flex items-center gap-2 border border-white/15 pr-2.5 shrink-0"
                    style={{ '--pill-index': index }}
                  >
                    {device.image_url && (
                      <span className="shrink-0" style={{ background: 'var(--stage)' }}>
                        <img
                          src={device.image_url}
                          alt=""
                          className="w-12 h-12 object-contain mix-blend-multiply p-1"
                          loading="lazy"
                        />
                      </span>
                    )}
                    <div className="text-left">
                      <p className="text-[15px] text-white truncate max-w-[120px] sm:max-w-[150px]">
                        {device.name}
                      </p>
                      <p className="text-sm text-[#c9a96e]">
                        {formatPrice(device.price, device.currency)}
                      </p>
                    </div>
                    <button
                      onClick={() => unpinDevice(device.id || device.slug)}
                      className="text-white/70 hover:text-white p-1.5 text-lg leading-none ml-1"
                      aria-label={`Remove ${device.name} from comparison`}
                      title="Remove"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto justify-end">
              <button
                onClick={clearPinned}
                className="text-base text-white/75 hover:text-white hover:underline underline-offset-4 px-3 py-1 transition-colors"
              >
                Clear
              </button>
              <button
                onClick={openCompareModal}
                disabled={pinned.length < 2}
                className="compare-tray-cta flex items-center gap-2"
              >
                <span>Compare Now</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
