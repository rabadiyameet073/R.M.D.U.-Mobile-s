import React from 'react';
import { Sparkles, Banknote, Gamepad2, Camera, BatteryCharging, Crown, Layers } from 'lucide-react';

import { ICONS_BY_NAME } from '../../lib/icons';

/*
 * The database value (`categories.icon`, a name from lib/icons.js) wins; the
 * keyword guess below only covers rows saved before icons had names (or with an
 * emoji), so an unknown value still renders something sensible.
 */

function guessIcon(key) {
  if (key.includes('budget') || key.includes('value') || key.includes('price')) return Banknote;
  if (key.includes('gaming') || key.includes('game') || key.includes('play')) return Gamepad2;
  if (key.includes('camera') || key.includes('photo') || key.includes('lens')) return Camera;
  if (key.includes('battery') || key.includes('power') || key.includes('charge') || key.includes('boss')) {
    return BatteryCharging;
  }
  if (key.includes('goat') || key.includes('flagship') || key.includes('best') || key.includes('ultra')) return Crown;
  if (key.includes('all')) return Sparkles;
  return Layers;
}

export default function CategoryIcon({ slug, name, icon, className = '', size = 18, strokeWidth = 1.75 }) {
  const stored = typeof icon === 'string' ? icon.trim().toLowerCase() : '';
  const Icon = ICONS_BY_NAME[stored] || guessIcon(`${slug || ''} ${name || ''} ${stored}`.toLowerCase());
  return (
    <Icon
      className={className}
      size={size}
      strokeWidth={strokeWidth}
      color="currentColor"
      aria-hidden="true"
    />
  );
}
