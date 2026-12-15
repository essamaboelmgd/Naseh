import type { Category } from '@/lib/api/client';

export type Tone = Category['tone'];

/** Full class strings so Tailwind can see them. Colours follow the Figma CategoryIcon set. */
export const TONE_CLASSES: Record<Tone, string> = {
  green: 'bg-brand-50 text-brand-500',
  blue: 'bg-info-50 text-info-500',
  orange: 'bg-orange-50 text-orange-400',
  amber: 'bg-warning-50 text-warning-700',
  pink: 'bg-pink-100 text-pink-600',
  violet: 'bg-violet-100 text-violet-600',
  teal: 'bg-sky-100 text-sky-600',
  red: 'bg-danger-50 text-danger-500',
  gray: 'bg-bg-soft text-ink-900',
};

export const TONES = Object.keys(TONE_CLASSES) as Tone[];
