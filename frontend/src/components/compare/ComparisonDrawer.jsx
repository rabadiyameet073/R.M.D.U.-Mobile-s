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
          className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-black/90 text-white border border-white/20 px-5 py-2.5 rounded-full shadow-2xl backdrop-blur-xl text-xs font-medium tracking-wide flex items-center gap-2 animate-bounce"
          role="status"
          aria-live="polite"
        >
          <span className="w-2 h-2 rounded-full bg-amber-400"></span>
          {notice}
        </aside>
      )}

      {pinned.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-40 bg-[#0F0F14]/95 border-t border-white/10 backdrop-blur-2xl px-4 py-3 sm:px-6 shadow-[0_-8px_32px_rgba(0,0,0,0.6)] transition-all duration-300"
          role="region"
          aria-label="Smartphone Comparison Tray"
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Pinned devices list */}
            <div className="flex items-center gap-3 overflow-x-auto w-full sm:w-auto py-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-white/50 shrink-0">
                Compare ({pinned.length}/4):
              </span>
              <div className="flex items-center gap-2">
                {pinned.map((device) => (
                  <div
                    key={device.id || device.slug}
                    className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 shrink-0 group hover:border-white/25 transition-colors"
                  >
                    {device.image_url && (
                      <img
                        src={device.image_url}
                        alt=""
                        className="w-6 h-6 object-contain rounded shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="text-left">
                      <p className="text-xs font-medium text-white/90 truncate max-w-[120px] sm:max-w-[150px]">
                        {device.name}
                      </p>
                      <p className="text-[10px] text-white/50">
                        {formatPrice(device.price)}
                      </p>
                    </div>
                    <button
                      onClick={() => unpinDevice(device.id || device.slug)}
                      className="text-white/40 hover:text-white/90 p-0.5 rounded text-sm leading-none ml-1"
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
                className="text-xs text-white/50 hover:text-white underline underline-offset-4 px-2 py-1 transition-colors"
              >
                Clear all
              </button>
              <button
                onClick={openCompareModal}
                disabled={pinned.length < 2}
                className={`text-xs font-semibold px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 ${
                  pinned.length >= 2
                    ? 'bg-amber-400 text-black hover:bg-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.35)] cursor-pointer'
                    : 'bg-white/10 text-white/30 cursor-not-allowed'
                }`}
              >
                <span>Compare Now</span>
                <span className="text-[10px] opacity-75">
                  ({pinned.length >= 2 ? `${pinned.length} phones` : 'Select 2+'})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
