import {
  CalendarClock,
  CreditCard,
  Crown,
  House,
  List,
  MessageSquare,
  Receipt,
  Settings,
  Target,
  Users,
  WalletCards,
} from 'lucide-react';
import type { MenuItem } from '@/components/layout/Menu';
import type { BottomItem, NavItem } from '@/components/layout/AppShell';

/** The desktop tabs, in the order of the Figma top navigation. */
export const APP_NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', also: ['/accounts'] },
  { to: '/transactions', label: 'العمليات' },
  { to: '/budgets', label: 'الميزانيات' },
  { to: '/plan', label: 'الخطة', also: ['/recurring', '/goals'] },
  {
    to: '/net-worth',
    label: 'صافي الثروة',
    also: ['/investments', '/gold', '/holdings', '/price-alerts'],
  },
  { to: '/debts', label: 'الديون', also: ['/people'] },
];

/** The phone tab bar; the record button sits between the two halves. */
export const APP_BOTTOM_NAV: BottomItem[] = [
  { to: '/', label: 'الرئيسية', icon: House, also: ['/accounts', '/more'] },
  { to: '/transactions', label: 'العمليات', icon: List },
  {
    to: '/plan',
    label: 'الخطة',
    icon: Target,
    also: [
      '/budgets',
      '/recurring',
      '/debts',
      '/people',
      '/splits',
      '/goals',
      '/net-worth',
      '/investments',
      '/gold',
      '/holdings',
      '/price-alerts',
    ],
  },
  { to: '/naseh', label: 'ناصح', icon: MessageSquare },
];

/** Everything without a tab of its own, behind the avatar. */
export const ACCOUNT_MENU: MenuItem[] = [
  { to: '/accounts', label: 'الحسابات', icon: WalletCards },
  { to: '/cards', label: 'بطاقات الائتمان', icon: CreditCard },
  { to: '/recurring', label: 'المدفوعات', icon: CalendarClock },
  { to: '/splits', label: 'تقسيم فاتورة', icon: Receipt },
  { to: '/people', label: 'الأشخاص', icon: Users },
  { to: '/subscription', label: 'الاشتراك', icon: Crown },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];
