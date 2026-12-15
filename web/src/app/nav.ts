import {
  ArrowLeftRight,
  CalendarClock,
  CreditCard,
  HandCoins,
  House,
  PiggyBank,
  Receipt,
  Settings,
  WalletCards,
} from 'lucide-react';
import type { NavItem } from '@/components/layout/AppShell';

/** `secondary` items sit behind the "المزيد" tab on small screens. */
export const APP_NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: House, end: true },
  { to: '/transactions', label: 'العمليات', icon: ArrowLeftRight },
  { to: '/accounts', label: 'الحسابات', icon: WalletCards },
  { to: '/budgets', label: 'الميزانيات', icon: PiggyBank },
  { to: '/recurring', label: 'المدفوعات', icon: CalendarClock },
  { to: '/debts', label: 'الديون', icon: HandCoins, secondary: true },
  { to: '/splits', label: 'تقسيم فاتورة', icon: Receipt, secondary: true },
  { to: '/subscription', label: 'الاشتراك', icon: CreditCard, secondary: true },
  { to: '/settings', label: 'الإعدادات', icon: Settings, secondary: true },
];
