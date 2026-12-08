import React, { useState } from 'react';
import { Sparkles, Target, Check, X } from 'lucide-react';
import { formatPrice, deviceHref, apiPost } from '../../lib/api';
import { iconFor } from '../../lib/icons';
import { useCompare } from '../../lib/useCompare';
import { budgetTiers, useSiteSettings } from '../../lib/useSiteSettings';

/**
 * Recommendation quiz.
 *
 * Every answer becomes a field of `POST /recommendations`, and the result card
 * shows only what that endpoint returns: the phone, its `match_score` and the
 * engine's `reason`. There is no local catalogue and no local scoring, so the
 * quiz can only ever recommend phones that exist in the database, ranked with
 * the weights the admin set in Admin → Rules.
 */

/*
 * The choices are site settings shared with the catalogue and the advisor:
 * `priorities` (id = the engine's `recommendation_rules.priority` key, plus
 * title, description and icon name) and `budget_tiers` ({id, label, min, max};
 * max null = no upper limit, so the engine's default ceiling applies).
 */

/* Only requirements the engine can enforce (see RecommendationRequest). */
const FEATURES = [
  { id: 'five_g', label: '5G connectivity', apply: (body) => ({ ...body, require_five_g: true }) },
  { id: 'nfc', label: 'NFC / tap-to-pay', apply: (body) => ({ ...body, require_nfc: true }) },
  { id: 'ram8', label: '8 GB RAM or more', apply: (body) => ({ ...body, min_ram_gb: 8 }) },
];

const RESULT_COUNT = 3;

export default function AiMatchmakerModal({ isOpen, onClose }) {
  const [step, setStep] = useState(1);
  const [priority, setPriority] = useState('gaming');
  const [budget, setBudget] = useState('20k-30k');
  const [selectedFeatures, setSelectedFeatures] = useState(['five_g']);
  const [result, setResult] = useState({ status: 'idle', items: [], error: null });
  const { pinDevice } = useCompare();
  const { settings } = useSiteSettings();
  const priorities = Array.isArray(settings.priorities) ? settings.priorities : [];
  const tiers = budgetTiers(settings);

  if (!isOpen) return null;

  const toggleFeature = (id) => {
    setSelectedFeatures((current) =>
      current.includes(id) ? current.filter((f) => f !== id) : [...current, id]
    );
  };

  const handleCalculateMatch = async () => {
    setStep(4);
    setResult({ status: 'loading', items: [], error: null });
    const band = tiers.find((tier) => tier.id === budget) || tiers[0] || {};
    const body = FEATURES.filter((feature) => selectedFeatures.includes(feature.id)).reduce(
      (acc, feature) => feature.apply(acc),
      {
        budget_min: band.min ?? 0,
        ...(band.max != null ? { budget_max: band.max } : {}),
        primary_priority: priority,
        limit: RESULT_COUNT,
      }
    );
    try {
      const response = await apiPost('/recommendations', body);
      setResult({ status: 'done', items: response?.items || [], error: null });
    } catch (error) {
      setResult({ status: 'error', items: [], error });
    }
  };

  const restart = () => {
    setResult({ status: 'idle', items: [], error: null });
    setStep(1);
  };

  const [top, ...alternatives] = result.items;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Smartphone recommendation quiz"
    >
      <div className="relative w-full max-w-xl bg-[#060607] border border-white/15 rounded-none shadow-2xl p-5 sm:p-8 flex flex-col overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#c9a96e]">
              RMDU Recommendation Engine
            </span>
            <h3 className="text-lg font-normal tracking-[0.04em] text-[#f4f1ea] mt-0.5">Find Your Perfect Smartphone</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 text-white/75 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Close quiz"
          >
            <X size={16} />
          </button>
        </div>

        {/* Step indicator */}
        {step <= 3 && (
          <div className="flex items-center justify-between my-5">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex-1 flex items-center">
                <div
                  className={`w-7 h-7 rounded-none text-xs font-medium flex items-center justify-center transition-colors border ${
                    step === s
                      ? 'bg-[#f4f1ea] text-[#080808] border-[#f4f1ea]'
                      : step > s
                      ? 'bg-[#c9a96e] text-[#080808] border-[#c9a96e]'
                      : 'bg-white/5 text-white/45 border-white/15'
                  }`}
                >
                  {step > s ? <Check size={12} strokeWidth={2.5} /> : s}
                </div>
                {s < 3 && (
                  <div className={`flex-1 h-px mx-2 transition-colors ${step > s ? 'bg-[#c9a96e]' : 'bg-white/12'}`} />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Step 1: Priority */}
        {step === 1 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-normal tracking-[0.03em] text-white/90">What matters most to you in daily use?</h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {priorities.map((p) => {
                const IconComponent = iconFor(p.icon);
                return (
                  <button
                    key={p.id}
                    onClick={() => setPriority(p.id)}
                    className={`w-full text-left p-3.5 rounded-none border transition-all flex items-start gap-3.5 ${
                      priority === p.id
                        ? 'bg-[#c9a96e]/10 border-[#c9a96e] text-white'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/25 text-white/70'
                    }`}
                  >
                    <span className="p-2 rounded-none bg-white/5 border border-white/10 text-[#c9a96e] shrink-0">
                      <IconComponent size={20} strokeWidth={1.5} />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#f4f1ea]">{p.title}</p>
                      <p className="text-xs text-white/55 mt-0.5">{p.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-4 flex justify-end">
              <button
                onClick={() => setStep(2)}
                className="bg-[#c9a96e] hover:bg-[#d4ba85] text-[#080808] font-medium uppercase tracking-[0.18em] text-[11px] px-5 py-2.5 rounded-none transition-colors duration-200 cursor-pointer"
              >
                Next: Budget &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Budget */}
        {step === 2 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-normal tracking-[0.03em] text-white/90">What is your budget?</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
              {tiers.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBudget(b.id)}
                  className={`p-4 rounded-none border text-left transition-all ${
                    budget === b.id
                      ? 'bg-[#c9a96e]/10 border-[#c9a96e] text-white'
                      : 'bg-white/[0.02] border-white/10 hover:border-white/25 text-white/70'
                  }`}
                >
                  <p className="text-sm font-normal text-[#f4f1ea]">{b.label}</p>
                </button>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button onClick={() => setStep(1)} className="text-xs uppercase tracking-[0.14em] text-white/55 hover:text-white transition-colors">
                &larr; Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="bg-[#c9a96e] hover:bg-[#d4ba85] text-[#080808] font-medium uppercase tracking-[0.18em] text-[11px] px-5 py-2.5 rounded-none transition-colors duration-200 cursor-pointer"
              >
                Next: Must-Haves &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Must-have requirements */}
        {step === 3 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-normal tracking-[0.03em] text-white/90">Any non-negotiable requirements?</h4>
            <div className="space-y-2 py-2">
              {FEATURES.map((f) => {
                const on = selectedFeatures.includes(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => toggleFeature(f.id)}
                    aria-pressed={on}
                    className={`w-full p-3 rounded-none border text-left text-xs font-normal flex items-center justify-between transition-all ${
                      on
                        ? 'bg-[#c9a96e]/10 border-[#c9a96e] text-white'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/25 text-white/65'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span
                      className={`w-4 h-4 rounded-none flex items-center justify-center text-[10px] ${
                        on ? 'bg-[#c9a96e] text-[#080808] font-bold' : 'border border-white/25'
                      }`}
                    >
                      {on ? <Check size={11} strokeWidth={2.5} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button onClick={() => setStep(2)} className="text-xs uppercase tracking-[0.14em] text-white/55 hover:text-white transition-colors">
                &larr; Back
              </button>
              <button
                onClick={handleCalculateMatch}
                className="bg-[#c9a96e] hover:bg-[#d4ba85] text-[#080808] font-medium uppercase tracking-[0.18em] text-[11px] px-6 py-2.5 rounded-none transition-colors duration-200 cursor-pointer flex items-center gap-1.5"
              >
                Show My Matches <Sparkles size={13} className="inline-block" />
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Results — only what the API returned */}
        {step === 4 && (
          <div className="py-2 space-y-4">
            {result.status === 'loading' ? (
              <div className="py-12 space-y-3 text-center" role="status" aria-live="polite">
                <div className="w-8 h-8 mx-auto border-2 border-[#c9a96e] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-white/60">Scoring the catalogue with your priorities…</p>
              </div>
            ) : result.status === 'error' ? (
              <div className="py-8 text-center space-y-2" role="alert">
                <p className="text-sm font-semibold text-white">We couldn't calculate a recommendation.</p>
                <p className="text-xs text-white/50">{result.error?.message || 'The recommendation service is unavailable.'}</p>
              </div>
            ) : !top ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm font-semibold text-white">No phone matches all of those answers yet.</p>
                <p className="text-xs text-white/50">Try a wider budget or fewer must-haves.</p>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none bg-[#c9a96e]/12 border border-[#c9a96e]/35 text-[#c9a96e] text-[11px] uppercase tracking-[0.16em] font-medium">
                    <Target size={13} className="inline-block text-[#c9a96e]" /> {Math.round(top.match_score)} / 100 match
                  </span>
                </div>

                <ResultCard item={top} />

                {alternatives.length ? (
                  <div className="space-y-2">
                    <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">Also worth a look</p>
                    {alternatives.map((item) => (
                      <a
                        key={item.device.id}
                        href={deviceHref(item.device)}
                        className="flex items-center justify-between gap-3 p-3 rounded-none border border-white/10 bg-white/[0.02] hover:border-[#c9a96e]/50 transition-colors"
                      >
                        <span className="text-xs font-medium text-[#f4f1ea]">{item.device.name}</span>
                        <span className="text-xs text-[#c9a96e] shrink-0">
                          {formatPrice(item.device.price, item.device.currency)} · {Math.round(item.match_score)}/100
                        </span>
                      </a>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => {
                      pinDevice(top.device);
                      onClose();
                    }}
                    className="w-full sm:w-auto text-[11px] uppercase tracking-[0.16em] px-4 py-2.5 rounded-none border border-[#c9a96e] bg-[#c9a96e]/18 hover:bg-[#c9a96e] text-[#f4f1ea] hover:text-[#080808] font-medium transition-colors duration-200"
                  >
                    Add to Compare
                  </button>
                  <a
                    href={deviceHref(top.device)}
                    className="w-full sm:w-auto text-center text-[11px] uppercase tracking-[0.16em] px-4 py-2.5 rounded-none bg-[#c9a96e] hover:bg-[#d4ba85] text-[#080808] font-medium transition-colors duration-200"
                  >
                    View Full Specs &rarr;
                  </a>
                </div>
              </>
            )}

            {result.status !== 'loading' ? (
              <div className="text-center">
                <button onClick={restart} className="text-xs uppercase tracking-[0.14em] text-white/50 hover:text-white transition-colors">
                  Retake quiz
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ item }) {
  const { device, reason, breakdown } = item;
  return (
    <div className="bg-white/[0.02] border border-white/12 border-l-2 border-l-[#c9a96e] rounded-none p-5 text-left flex flex-col sm:flex-row items-center gap-5">
      {device.image_url ? (
        <img src={device.image_url} alt={device.name} className="w-28 h-28 object-contain rounded-none shrink-0" />
      ) : null}
      <div className="flex-1">
        {device.brand?.name ? (
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">{device.brand.name}</span>
        ) : null}
        <h4 className="text-base font-normal text-[#f4f1ea] mt-0.5">{device.name}</h4>
        <p className="text-sm font-normal text-[#c9a96e] mt-1">{formatPrice(device.price, device.currency)}</p>
        {reason ? <p className="text-xs text-white/60 mt-2">{reason}</p> : null}
        {breakdown?.notes?.length ? (
          <ul className="text-[11px] text-white/40 mt-2 space-y-0.5">
            {breakdown.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
