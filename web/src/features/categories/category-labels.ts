import type { Category } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';

const ICON_NAMES: Record<Category['icon'], [string, string]> = {
  food: ['أكل', 'Food'],
  cart: ['عربة تسوق', 'Cart'],
  bag: ['شنطة', 'Bag'],
  car: ['عربية', 'Car'],
  bolt: ['كهربا', 'Power'],
  home: ['بيت', 'Home'],
  heart: ['قلب', 'Heart'],
  book: ['كتاب', 'Book'],
  game: ['لعب', 'Games'],
  phone: ['موبايل', 'Phone'],
  gift: ['هدية', 'Gift'],
  repeat: ['تكرار', 'Repeat'],
  receipt: ['إيصال', 'Receipt'],
  dots: ['نقط', 'Dots'],
  bank: ['بنك', 'Bank'],
  briefcase: ['شنطة شغل', 'Briefcase'],
  chart: ['رسم بياني', 'Chart'],
  coffee: ['قهوة', 'Coffee'],
  plane: ['سفر', 'Travel'],
  shirt: ['لبس', 'Clothes'],
  baby: ['أطفال', 'Baby'],
  paw: ['حيوانات', 'Pets'],
  tools: ['صيانة', 'Tools'],
  sparkles: ['لمعة', 'Sparkles'],
};

const TONE_NAMES: Record<Category['tone'], [string, string]> = {
  green: ['أخضر', 'Green'],
  blue: ['أزرق', 'Blue'],
  orange: ['برتقالي', 'Orange'],
  amber: ['كهرماني', 'Amber'],
  pink: ['وردي', 'Pink'],
  violet: ['بنفسجي', 'Violet'],
  teal: ['تركواز', 'Teal'],
  red: ['أحمر', 'Red'],
  gray: ['رمادي', 'Grey'],
};

export const iconName = (icon: Category['icon']) => say(...ICON_NAMES[icon]);
export const toneName = (tone: Category['tone']) => say(...TONE_NAMES[tone]);
