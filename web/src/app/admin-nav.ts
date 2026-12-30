import {
  Ban,
  BellRing,
  ChartNoAxesCombined,
  ChartPie,
  CreditCard,
  Ellipsis,
  Gift,
  Hourglass,
  Landmark,
  LayoutDashboard,
  Megaphone,
  ReceiptText,
  ScrollText,
  Tags,
  TicketPercent,
  Users,
  Wallet,
} from 'lucide-react';
import type { BottomItem } from '@/components/layout/AppShell';

export interface AdminNavGroup {
  label: string;
  items: BottomItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: 'الرئيسية',
    items: [
      { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard },
      { to: '/admin/analytics', label: 'التحليلات', icon: ChartPie },
    ],
  },
  {
    label: 'المستخدمين',
    items: [
      { to: '/admin/users', label: 'المستخدمين', icon: Users },
      { to: '/admin/waitlist', label: 'قايمة الانتظار', icon: Hourglass },
      { to: '/admin/blocks', label: 'قايمة الحظر', icon: Ban },
      { to: '/admin/broadcasts', label: 'إرسال إشعارات', icon: BellRing },
    ],
  },
  {
    label: 'الاشتراكات',
    items: [
      { to: '/admin/orders', label: 'طلبات الاشتراك', icon: ReceiptText },
      { to: '/admin/plans', label: 'الباقات', icon: Tags },
      { to: '/admin/promo-codes', label: 'الأكواد والكوبونات', icon: TicketPercent },
      { to: '/admin/offers', label: 'العروض', icon: Gift },
      { to: '/admin/payment-methods', label: 'طرق الدفع', icon: CreditCard },
    ],
  },
  {
    label: 'الفلوس والتسويق',
    items: [
      { to: '/admin/finance', label: 'المالية', icon: Wallet },
      { to: '/admin/marketing', label: 'الإعلانات والتسويق', icon: Megaphone },
    ],
  },
  {
    label: 'النظام',
    items: [
      { to: '/admin/prices', label: 'أسعار الأصول', icon: ChartNoAxesCombined },
      { to: '/admin/investment-types', label: 'أنواع الاستثمار', icon: Landmark },
      { to: '/admin/audit', label: 'السجل', icon: ScrollText },
    ],
  },
];

export const ADMIN_BOTTOM_NAV: BottomItem[] = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard },
  { to: '/admin/orders', label: 'الطلبات', icon: ReceiptText },
  { to: '/admin/users', label: 'المستخدمين', icon: Users },
  { to: '/admin/finance', label: 'المالية', icon: Wallet },
  { to: '/admin/more', label: 'المزيد', icon: Ellipsis },
];
