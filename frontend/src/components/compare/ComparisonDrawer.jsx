import React, { useEffect } from 'react';
import { useCompare } from '../../lib/useCompare';
import { formatPrice } from '../../lib/api';

export default function ComparisonDrawer() {
  const { pinned, unpinDevice, clearPinned, openCompareModal, notice } = useCompare();

  useEffect(() => {
    document.body.classList.toggle('has-compare-tray', pinned.length > 0);
    return () => {
      document.body.classList.remove('has-compare-tray');
    };
  }, [pinned.length]);

  if (pinned.length === 0 && !notice) return null;

  return (
    <>
      {notice && (
        <aside
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[9995] max-w-[calc(100vw-32px)] text-center bg-[#08080a]/95 text-[#f4f1ea] border border-[#c9a96e]/40 px-5 py-2.5 shadow-2xl backdrop-blur-xl text-[11px] uppercase tracking-[0.18em] flex items-center justify-center gap-2.5"
          role="status"
          aria-live="polite"
        >
          <span className="w-1.5 h-1.5 bg-[#c9a96e]"></span>
          {notice}
        </aside>
      )}

      {pinned.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-40 bg-[#070709]/95 border-t border-white/10 backdrop-blur-2xl px-4 py-3 sm:px-6 shadow-[0_-12px_36px_rgba(0,0,0,0.75)] transition-all duration-300"
          role="region"
          aria-label="Smartphone Comparison Tray"
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Pinned devices list */}
            <div className="flex items-center gap-3 overflow-x-auto w-full sm:w-auto py-1">
              <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/55 shrink-0">
                Compare ({pinned.length}/4)
              </span>
              <div className="flex items-center gap-2">
                {pinned.map((device) => (
                  <div
                    key={device.id || device.slug}
                    className="flex items-center gap-2 bg-white/[0.03] border border-white/10 px-2.5 py-1.5 shrink-0 group hover:border-[#c9a96e]/50 transition-colors"
                  >
                    {device.image_url && (
                      <img
                        src={device.image_url}
                        alt=""
                        className="w-6 h-6 object-contain shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="text-left">
                      <p className="text-xs font-light text-white/90 truncate max-w-[120px] sm:max-w-[150px]">
                        {device.name}
                      </p>
                      <p className="text-[10px] text-[#c9a96e]/85 tracking-wider">
                        {formatPrice(device.price)}
                      </p>
                    </div>
                    <button
                      onClick={() => unpinDevice(device.id || device.slug)}
                      className="text-white/40 hover:text-white p-0.5 text-sm leading-none ml-1"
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
                className="text-[11px] uppercase tracking-[0.18em] text-white/50 hover:text-white border-b border-transparent hover:border-white/40 px-1 py-1 transition-colors"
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
