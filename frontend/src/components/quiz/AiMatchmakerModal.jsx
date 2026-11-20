import React, { useState } from 'react';
import {
  Gamepad2,
  Camera,
  BatteryCharging,
  Banknote,
  Crown,
  Sparkles,
  Target,
  Check,
  X,
} from 'lucide-react';
import { DEVICES } from '../../lib/mockData';
import { formatPrice, deviceHref, apiPost } from '../../lib/api';
import { useCompare } from '../../lib/useCompare';

const PRIORITIES = [
  { id: 'gaming', title: 'Competitive Gaming', desc: 'Sustained 90/120 FPS, thermal cooling, low touch latency', icon: Gamepad2 },
  { id: 'camera', title: 'Studio Photography', desc: 'Natural skin tones, OIS, low-light details, 4K HDR video', icon: Camera },
  { id: 'battery', title: '2-Day Battery Marathon', desc: '5,000+ mAh capacity, minimal standby drain, 100W+ charging', icon: BatteryCharging },
  { id: 'budget', title: 'Maximum Value for Money', desc: 'Highest benchmark specs per rupee with zero gimmicks', icon: Banknote },
  { id: 'all-rounder', title: 'Uncompromising Flagship', desc: 'Premium materials, LTPO display, longest software updates', icon: Crown },
];

const BUDGET_TIERS = [
  { id: 'sub-25k', label: 'Under ₹25,000', desc: 'Budget Killer territory' },
  { id: '25k-40k', label: '₹25,000 – ₹40,000', desc: 'Mid-range performance sweet spot' },
  { id: '40k-70k', label: '₹40,000 – ₹70,000', desc: 'Flagship killer excellence' },
  { id: 'above-70k', label: '₹70,000+', desc: 'No-compromise ultra titans' },
];

const FEATURES = [
  { id: 'charging', label: '100W+ Hyper Charging' },
  { id: 'updates', label: '4+ Years OS Updates' },
  { id: 'ip68', label: 'IP68 Water Ingress Protection' },
  { id: 'telephoto', label: 'Dedicated Periscope Zoom' },
  { id: 'clean-ui', label: 'Clean UI without Bloatware' },
];

export default function AiMatchmakerModal({ isOpen, onClose }) {
  const [step, setStep] = useState(1);
  const [priority, setPriority] = useState('gaming');
  const [budget, setBudget] = useState('40k-70k');
  const [selectedFeatures, setSelectedFeatures] = useState(['charging', 'updates']);
  const [dynamicMatch, setDynamicMatch] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const { pinDevice } = useCompare();

  if (!isOpen) return null;

  const toggleFeature = (id) => {
    setSelectedFeatures((current) =>
      current.includes(id) ? current.filter((f) => f !== id) : [...current, id]
    );
  };

  const handleCalculateMatch = async () => {
    setIsCalculating(true);
    setStep(4);
    try {
      const budgetMap = {
        'sub-25k': { min: 0, max: 25000 },
        '25k-40k': { min: 25001, max: 40000 },
        '40k-70k': { min: 40001, max: 70000 },
        'above-70k': { min: 70001, max: 200000 },
      };
      const prioMap = {
        gaming: 'gaming',
        camera: 'camera',
        battery: 'battery',
        budget: 'value',
        'all-rounder': 'all-rounder',
      };
      const bRange = budgetMap[budget] || { min: 0, max: 200000 };
      const reqPriority = prioMap[priority] || 'all-rounder';

      const response = await apiPost('/recommendations', {
        budget_min: bRange.min,
        budget_max: bRange.max,
        primary_priority: reqPriority,
        require_five_g: selectedFeatures.includes('charging') || true,
        limit: 1,
      });

      if (response?.items?.length) {
        const top = response.items[0];
        setDynamicMatch({
          device: top.device,
          matchPercentage: Math.round(Math.min((top.score || 0.92) * 100, 99)),
          verdict: top.verdict || `Top recommendation for ${priority} with precision benchmark composite weighting.`,
        });
      }
    } catch {
      // Graceful fallback to local algorithm
    } finally {
      setIsCalculating(false);
    }
  };

  // Local fallback match algorithm
  const calculateBestMatch = () => {
    let topDevice = DEVICES[0];
    let topScore = 0;

    DEVICES.forEach((device) => {
      let score = 70; // Base score
      if (priority === 'gaming' && (device.categories.includes('gaming-guru') || device.scores.performance_score > 90)) score += 15;
      if (priority === 'camera' && (device.categories.includes('camera-champ') || device.scores.camera_score > 90)) score += 15;
      if (priority === 'battery' && (device.categories.includes('battery-boss') || device.scores.battery_score > 90)) score += 15;
      if (priority === 'budget' && device.price < 35000) score += 15;
      if (priority === 'all-rounder' && device.overall_score >= 90) score += 15;

      // Budget scoring
      if (budget === 'sub-25k' && device.price <= 26000) score += 12;
      else if (budget === '25k-40k' && device.price > 25000 && device.price <= 40000) score += 12;
      else if (budget === '40k-70k' && device.price > 40000 && device.price <= 70000) score += 12;
      else if (budget === 'above-70k' && device.price > 70000) score += 12;

      // Feature match
      if (selectedFeatures.includes('charging') && device.specs.charging_watt >= 100) score += 4;
      if (selectedFeatures.includes('updates') && device.specs.guaranteed_updates >= 4) score += 4;
      if (selectedFeatures.includes('ip68') && device.specs.ip_rating === 'IP68') score += 4;

      if (score > topScore) {
        topScore = score;
        topDevice = device;
      }
    });

    return {
      device: topDevice,
      matchPercentage: Math.min(topScore, 98),
    };
  };

  const localMatch = calculateBestMatch();
  const activeDevice = dynamicMatch?.device || localMatch.device;
  const activePercentage = dynamicMatch?.matchPercentage || localMatch.matchPercentage;
  const activeVerdict = dynamicMatch?.verdict || activeDevice.verdict || activeDevice.extra?.retail_notes || 'Engine recommendation matching your target specifications.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="AI Smartphone Matchmaker Quiz"
    >
      <div className="relative w-full max-w-xl bg-[#0F0F16] border border-white/10 rounded-2xl shadow-2xl p-6 sm:p-8 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              RMDU AI Decision Engine
            </span>
            <h3 className="text-lg font-bold text-white">Find Your Perfect Smartphone</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Close matchmaker quiz"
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
                  className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center transition-colors ${
                    step === s
                      ? 'bg-amber-400 text-black shadow-[0_0_12px_rgba(245,158,11,0.5)]'
                      : step > s
                      ? 'bg-emerald-500 text-black'
                      : 'bg-white/10 text-white/40'
                  }`}
                >
                  {step > s ? <Check size={12} strokeWidth={3} /> : s}
                </div>
                {s < 3 && (
                  <div
                    className={`flex-1 h-0.5 mx-2 transition-colors ${
                      step > s ? 'bg-emerald-500' : 'bg-white/10'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Step 1: Priority */}
        {step === 1 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-semibold text-white/90">
              What matters most to you in your daily usage?
            </h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {PRIORITIES.map((p) => {
                const IconComponent = p.icon;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPriority(p.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3.5 ${
                      priority === p.id
                        ? 'bg-amber-400/10 border-amber-400 text-white'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/20 text-white/70'
                    }`}
                  >
                    <span className="p-2 rounded-lg bg-white/5 text-amber-400 shrink-0">
                      <IconComponent size={20} strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{p.title}</p>
                      <p className="text-xs text-white/50 mt-0.5">{p.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-4 flex justify-end">
              <button
                onClick={() => setStep(2)}
                className="bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                Next: Budget &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Budget */}
        {step === 2 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-semibold text-white/90">
              What is your target budget comfort window?
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
              {BUDGET_TIERS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setBudget(b.id)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    budget === b.id
                      ? 'bg-amber-400/10 border-amber-400 text-white'
                      : 'bg-white/[0.02] border-white/10 hover:border-white/20 text-white/70'
                  }`}
                >
                  <p className="text-sm font-bold text-white">{b.label}</p>
                  <p className="text-xs text-white/50 mt-1">{b.desc}</p>
                </button>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(1)}
                className="text-xs text-white/50 hover:text-white transition-colors"
              >
                &larr; Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                Next: Must-Have Features &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Must-Have Features */}
        {step === 3 && (
          <div className="space-y-3 py-2">
            <h4 className="text-sm font-semibold text-white/90">
              Select your non-negotiable hardware perks:
            </h4>
            <div className="space-y-2 py-2">
              {FEATURES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => toggleFeature(f.id)}
                  className={`w-full p-3 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all ${
                    selectedFeatures.includes(f.id)
                      ? 'bg-amber-400/10 border-amber-400 text-white'
                      : 'bg-white/[0.02] border-white/10 hover:border-white/20 text-white/60'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] ${
                    selectedFeatures.includes(f.id) ? 'bg-amber-400 text-black font-bold' : 'border border-white/20'
                  }`}>
                    {selectedFeatures.includes(f.id) ? <Check size={11} strokeWidth={3} /> : null}
                  </span>
                </button>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between">
              <button
                onClick={() => setStep(2)}
                className="text-xs text-white/50 hover:text-white transition-colors"
              >
                &larr; Back
              </button>
              <button
                onClick={handleCalculateMatch}
                disabled={isCalculating}
                className="bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs px-6 py-2.5 rounded-lg transition-colors shadow-[0_0_20px_rgba(245,158,11,0.35)] cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                {isCalculating ? (
                  'Computing Recommendation…'
                ) : (
                  <>
                    Calculate Top Recommendation <Sparkles size={13} className="inline-block" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Results */}
        {step === 4 && (
          <div className="py-2 space-y-4 text-center">
            {isCalculating ? (
              <div className="py-12 space-y-3">
                <div className="w-8 h-8 mx-auto border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-white/60">Scoring catalog models with precision benchmark weighting…</p>
              </div>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <Target size={13} className="inline-block text-emerald-400" /> {activePercentage}% Compatibility Match
                  </span>
                </div>

                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-5 text-left flex flex-col sm:flex-row items-center gap-5">
                  {activeDevice.image_url && (
                    <img
                      src={activeDevice.image_url}
                      alt={activeDevice.name}
                      className="w-28 h-28 object-contain rounded-xl shrink-0"
                    />
                  )}
                  <div className="flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                      {activeDevice.brand?.name || activeDevice.brand || 'RMDU Verified'}
                    </span>
                    <h4 className="text-base font-bold text-white mt-0.5">
                      {activeDevice.name}
                    </h4>
                    <p className="text-sm font-semibold text-amber-400 mt-1">
                      {formatPrice(activeDevice.price, activeDevice.currency)}
                    </p>
                    <p className="text-xs text-white/60 mt-2 line-clamp-2">
                      {activeVerdict}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <button
                    onClick={() => {
                      setDynamicMatch(null);
                      setStep(1);
                    }}
                    className="text-xs text-white/50 hover:text-white transition-colors"
                  >
                    Retake Quiz
                  </button>
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        pinDevice(activeDevice);
                        onClose();
                      }}
                      className="flex-1 sm:flex-none text-xs px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors"
                    >
                      Add to Compare
                    </button>
                    <a
                      href={deviceHref(activeDevice)}
                      className="flex-1 sm:flex-none text-xs px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold transition-colors shadow-lg"
                    >
                      View Full Specs &rarr;
                    </a>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
