import type { Broadcast } from '@/lib/api/client';

export type Audience = Broadcast['audience'];

export const AUDIENCES = {
  ALL: 'كل المستخدمين',
  FREE: 'اللي على الباقة المجانية',
  PAID: 'اللي على باقة مدفوعة أو تجربة',
  GOVERNORATE: 'محافظة معينة',
  SELECTED: 'ناس أختارهم',
} as const satisfies Record<Audience, string>;

/** The pages an announcement may open, on the web and in the app. */
export const DESTINATIONS = [
  { value: '', label: 'من غير صفحة' },
  { value: '/', label: 'الرئيسية' },
  { value: '/subscription', label: 'الاشتراك والباقات' },
  { value: '/transactions', label: 'العمليات' },
  { value: '/budgets', label: 'الميزانيات' },
  { value: '/goals', label: 'الأهداف' },
  { value: '/investments', label: 'الاستثمارات' },
] as const;
