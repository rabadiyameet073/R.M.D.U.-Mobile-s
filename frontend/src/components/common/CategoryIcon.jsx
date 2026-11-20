import React from 'react';
import {
  Sparkles,
  Banknote,
  Gamepad2,
  Camera,
  BatteryCharging,
  Crown,
  Layers,
} from 'lucide-react';

export default function CategoryIcon({ slug, name, icon, className = '', size = 18, strokeWidth = 1.75 }) {
  const key = `${slug || ''} ${name || ''} ${icon || ''}`.toLowerCase();

  if (key.includes('budget') || key.includes('value') || key.includes('price')) {
    return <Banknote className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (key.includes('gaming') || key.includes('game') || key.includes('play')) {
    return <Gamepad2 className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (key.includes('camera') || key.includes('photo') || key.includes('lens')) {
    return <Camera className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (key.includes('battery') || key.includes('power') || key.includes('charge') || key.includes('boss')) {
    return <BatteryCharging className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (key.includes('goat') || key.includes('flagship') || key.includes('best') || key.includes('ultra')) {
    return <Crown className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (key.includes('all')) {
    return <Sparkles className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  return <Layers className={className} size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
