import type { Category } from '@/lib/api/client';

export type Tone = Category['tone'];

/** Full class strings so Tailwind can see them. */
export const TONE_CLASSES: Record<Tone, string> = {
  green: 'bg-brand-50 text-brand-600',
  blue: 'bg-info-50 text-info-500',
  orange: 'bg-orange-50 text-orange-500',
  amber: 'bg-warning-50 text-warning-500',
  pink: 'bg-pink-50 text-pink-500',
  violet: 'bg-violet-50 text-violet-500',
  teal: 'bg-teal-50 text-teal-500',
  red: 'bg-danger-50 text-danger-500',
  gray: 'bg-bg-soft text-ink-600',
};

export const TONES = Object.keys(TONE_CLASSES) as Tone[];
