import {
  BookOpen,
  Dumbbell,
  Footprints,
  GlassWater,
  GraduationCap,
  Heart,
  MoonStar,
  Mosque,
  Star,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { HabitIconKey } from './habits-api';

export const ICONS: Record<HabitIconKey, { icon: LucideIcon; label: string }> = {
  MOSQUE: { icon: Mosque, label: 'صلاة' },
  BOOK: { icon: BookOpen, label: 'قراءة' },
  WATER: { icon: GlassWater, label: 'مية' },
  GYM: { icon: Dumbbell, label: 'تمرين' },
  WALK: { icon: Footprints, label: 'مشي' },
  SLEEP: { icon: MoonStar, label: 'نوم' },
  STUDY: { icon: GraduationCap, label: 'مذاكرة' },
  MONEY: { icon: Wallet, label: 'فلوس' },
  HEART: { icon: Heart, label: 'صحة' },
  STAR: { icon: Star, label: 'حاجة تانية' },
};

export const SUGGESTIONS: readonly { title: string; icon: HabitIconKey }[] = [
  { title: 'صلاة الفجر في وقتها', icon: 'MOSQUE' },
  { title: 'قراءة القرآن', icon: 'BOOK' },
  { title: 'شرب 2 لتر مية', icon: 'WATER' },
  { title: 'مشي 20 دقيقة', icon: 'WALK' },
  { title: 'النوم بدري', icon: 'SLEEP' },
  { title: 'تسجيل مصاريف اليوم', icon: 'MONEY' },
];
