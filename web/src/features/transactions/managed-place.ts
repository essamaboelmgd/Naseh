import { ApiError } from '@/lib/api/client';

export interface ManagedPlace {
  to: string;
  note: string;
  link: string;
}

const PLACES: Record<string, ManagedPlace> = {
  MANAGED_BY_DEBT: {
    to: '/debts',
    note: 'العملية دي تابعة لدين، فبتتعدل أو بتتمسح من صفحة الدين.',
    link: 'افتح الديون',
  },
  MANAGED_BY_SPLIT: {
    to: '/splits',
    note: 'المصروف ده جزء من فاتورة متقسمة، فبيتمسح بإلغاء التقسيمة.',
    link: 'افتح الفواتير المتقسمة',
  },
  MANAGED_BY_RECURRING: {
    to: '/recurring',
    note: 'دي دفعة التزام، فبتتلغي من صفحة الالتزام.',
    link: 'افتح الالتزامات',
  },
};

export function placeForManager(
  manager: 'DEBT' | 'RECURRING' | 'SPLIT' | null,
  debtId?: string,
): ManagedPlace | null {
  const place = manager ? PLACES[`MANAGED_BY_${manager}`] : undefined;
  if (!place) return null;
  return debtId ? { ...place, to: `/debts/${debtId}`, link: 'افتح الدين' } : place;
}

/** Where to undo a transaction the server refused to delete because something else owns it. */
export function managedPlace(error: unknown) {
  const reason = error instanceof ApiError ? error.details?.reason : undefined;
  return typeof reason === 'string' ? (PLACES[reason] ?? null) : null;
}
