import type { AdminOrder } from '@/lib/api/client';

export type OrderStatus = AdminOrder['status'];

export const ORDER_STATUS = {
  PENDING: { label: 'مستنية', tone: 'warning' },
  APPROVED: { label: 'اتفعّلت', tone: 'brand' },
  REJECTED: { label: 'اترفضت', tone: 'danger' },
  CANCELED: { label: 'اتلغت', tone: 'neutral' },
  REFUNDED: { label: 'اترجعت', tone: 'neutral' },
} as const satisfies Record<OrderStatus, { label: string; tone: string }>;

export const orderPerson = ({ user }: Pick<AdminOrder, 'user'>) =>
  user ? (user.name ?? user.phone ?? user.email ?? 'بدون اسم') : 'حساب ممسوح';
