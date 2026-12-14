import type { Budget } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

export const STATUS_BAR: Record<Budget['status'], string> = {
  ON_TRACK: 'bg-brand-500',
  NEAR: 'bg-warning-500',
  OVER: 'bg-danger-500',
};

export const STATUS_BADGE: Record<Budget['status'], 'brand' | 'warning' | 'danger'> = {
  ON_TRACK: 'brand',
  NEAR: 'warning',
  OVER: 'danger',
};

export const STATUS_LABEL: Record<Budget['status'], string> = {
  ON_TRACK: 'ماشي كويس',
  NEAR: 'قربت تخلص',
  OVER: 'عديت الحد',
};

export const PERIOD_LABEL: Record<Budget['period'], string> = {
  WEEKLY: 'أسبوعي',
  MONTHLY: 'شهري',
};

export function daysLeftLabel(days: number) {
  if (days <= 1) return 'آخر يوم';
  if (days === 2) return 'فاضل يومين';
  if (days <= 10) return `فاضل ${formatCount(days)} أيام`;
  return `فاضل ${formatCount(days)} يوم`;
}
