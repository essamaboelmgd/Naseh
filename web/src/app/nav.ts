import {
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardCheck,
  CreditCard,
  Crown,
  HandCoins,
  House,
  Landmark,
  List,
  ListChecks,
  ListTodo,
  MessageSquare,
  Mic,
  Receipt,
  Settings,
  Target,
  Users,
  WalletCards,
  Gem,
  Coins,
  UserRound,
} from 'lucide-react';
import type { MenuItem } from '@/components/layout/Menu';
import type { BottomItem, NavGroup } from '@/components/layout/AppShell';

export const APP_NAV: NavGroup[] = [
  {
    items: [
      { to: '/', label: 'نظرة عامة', icon: House },
      { to: '/transactions', label: 'العمليات', icon: List },
      { to: '/accounts', label: 'الحسابات', icon: WalletCards },
      { to: '/cards', label: 'البطاقات', icon: CreditCard },
    ],
  },
  {
    label: 'التخطيط',
    items: [
      { to: '/budgets', label: 'الميزانيات', icon: ChartNoAxesCombined },
      { to: '/plan', label: 'الخطة المالية', icon: Landmark },
      { to: '/recurring', label: 'الالتزامات والاشتراكات', icon: CalendarClock },
      { to: '/goals', label: 'الأهداف', icon: Target },
    ],
  },
  {
    label: 'الثروة',
    items: [
      { to: '/net-worth', label: 'صافي الثروة', icon: Coins, also: ['/holdings'] },
      {
        to: '/investments',
        label: 'الاستثمارات',
        icon: ChartNoAxesCombined,
        also: ['/price-alerts'],
      },
      { to: '/gold', label: 'الذهب', icon: Gem },
    ],
  },
  {
    label: 'الناس',
    items: [
      { to: '/debts', label: 'الديون والسلف', icon: HandCoins },
      { to: '/people', label: 'الناس', icon: UserRound },
      { to: '/splits', label: 'تقسيم فاتورة', icon: Receipt },
      { to: '/family', label: 'العيلة', icon: Users },
    ],
  },
  {
    label: 'أدوات ذكية',
    items: [
      { to: '/naseh', label: 'اسأل ناصح', icon: MessageSquare, premium: true },
      { to: '/capture', label: 'التسجيل التلقائي', icon: Mic },
      { to: '/daily-review', label: 'المراجعة اليومية', icon: ClipboardCheck },
      { to: '/tasks', label: 'المهام والمواعيد', icon: ListTodo },
      { to: '/habits', label: 'العادات', icon: ListChecks },
    ],
  },
];

export const APP_BOTTOM_NAV: BottomItem[] = [
  {
    to: '/',
    label: 'الرئيسية',
    icon: House,
    also: ['/accounts', '/more', '/family', '/daily-review'],
  },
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
      '/tasks',
      '/habits',
    ],
  },
  { to: '/naseh', label: 'ناصح', icon: MessageSquare },
];

export const ACCOUNT_MENU: MenuItem[] = [
  { to: '/accounts', label: 'الحسابات', icon: WalletCards },
  { to: '/cards', label: 'بطاقات الائتمان', icon: CreditCard },
  { to: '/recurring', label: 'المدفوعات', icon: CalendarClock },
  { to: '/splits', label: 'تقسيم فاتورة', icon: Receipt },
  { to: '/people', label: 'الأشخاص', icon: Users },
  { to: '/tasks', label: 'المهام والمواعيد', icon: ListTodo },
  { to: '/habits', label: 'العادات', icon: ListChecks },
  { to: '/daily-review', label: 'المراجعة اليومية', icon: ClipboardCheck },
  { to: '/family', label: 'العيلة', icon: Users },
  { to: '/subscription', label: 'الاشتراك', icon: Crown },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];
