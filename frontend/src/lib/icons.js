/**
 * Icon names the database may store (`categories.icon`, `trust.features[].icon`,
 * `priorities[].icon`) → Lucide components.
 *
 * The database holds a *name*, never markup, so the admin chooses an icon by
 * typing one of these keys. To offer a new icon, add it here and list it in
 * CLAUDE.md ("Icon names").
 */

import {
  Banknote,
  BatteryCharging,
  Camera,
  Crown,
  Gamepad2,
  Layers,
  Microscope,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Zap,
} from 'lucide-react';

export const ICONS_BY_NAME = {
  banknote: Banknote,
  money: Banknote,
  gamepad: Gamepad2,
  'gamepad-2': Gamepad2,
  camera: Camera,
  battery: BatteryCharging,
  'battery-charging': BatteryCharging,
  crown: Crown,
  sparkles: Sparkles,
  layers: Layers,
  microscope: Microscope,
  scale: Scale,
  target: Target,
  shield: ShieldCheck,
  star: Star,
  zap: Zap,
};

/** The component for a stored icon name, or `fallback` when it is unknown. */
export function iconFor(name, fallback = Sparkles) {
  const key = typeof name === 'string' ? name.trim().toLowerCase() : '';
  return ICONS_BY_NAME[key] || fallback;
}
