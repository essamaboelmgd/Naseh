import {
  Baby,
  BookOpen,
  CarFront,
  ChartLine,
  Gamepad2,
  Gift,
  Heart,
  House,
  Laptop,
  Plane,
  Smartphone,
  Shield,
  Sparkles,
  Wrench,
  Gem,
  type LucideIcon,
} from 'lucide-react';
import type { Goal } from '@/lib/api/client';

export type GoalIconKey = Goal['icon'];
export type GoalStatus = Goal['status'];

export const GOAL_ICONS: Record<GoalIconKey, LucideIcon> = {
  shield: Shield,
  car: CarFront,
  home: House,
  gift: Gift,
  laptop: Laptop,
  plane: Plane,
  heart: Heart,
  book: BookOpen,
  phone: Smartphone,
  ring: Gem,
  baby: Baby,
  tools: Wrench,
  game: Gamepad2,
  chart: ChartLine,
  sparkles: Sparkles,
};

export const GOAL_ICON_KEYS = Object.keys(GOAL_ICONS) as GoalIconKey[];

export const GOAL_ICON_LABEL: Record<GoalIconKey, string> = {
  shield: 'طوارئ',
  car: 'عربية',
  home: 'بيت',
  gift: 'هدية',
  laptop: 'لابتوب',
  plane: 'سفر',
  heart: 'قلب',
  book: 'تعليم',
  phone: 'موبايل',
  ring: 'جواز',
  baby: 'طفل',
  tools: 'صيانة',
  game: 'ترفيه',
  chart: 'استثمار',
  sparkles: 'حاجة تانية',
};

export const STATUS_LABEL: Record<GoalStatus, string> = {
  ON_TRACK: 'على الطريق',
  BEHIND: 'محتاج زيادة',
  DONE: 'تم',
};

export const STATUS_BADGE_TONE = {
  ON_TRACK: 'neutral',
  BEHIND: 'warning',
  DONE: 'brand',
} as const;

export const STATUS_BAR: Record<GoalStatus, string> = {
  ON_TRACK: 'bg-brand-500',
  BEHIND: 'bg-warning-500',
  DONE: 'bg-brand-500',
};
