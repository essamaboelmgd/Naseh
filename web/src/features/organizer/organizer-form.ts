import { parsePounds, toLocalInput, toPoundsText } from '@/lib/format';
import type { OrganizerInput, OrganizerItem } from './organizer-api';

export interface OrganizerForm {
  title: string;
  kind: OrganizerItem['kind'];
  dueAt: string;
  priority: OrganizerItem['priority'];
  amount: string;
  currency: string;
}

export type OrganizerErrors = Partial<Record<'title' | 'dueAt' | 'amount' | 'currency', string>>;

export function initialForm(item?: OrganizerItem): OrganizerForm {
  return {
    title: item?.title ?? '',
    kind: item?.kind ?? 'TASK',
    dueAt: item?.dueAt ? toLocalInput(item.dueAt) : '',
    priority: item?.priority ?? 'NORMAL',
    amount: item?.amount != null ? toPoundsText(item.amount) : '',
    currency: item?.currency ?? 'EGP',
  };
}

export function validateForm(form: OrganizerForm): OrganizerErrors {
  const errors: OrganizerErrors = {};
  if (form.title.trim().length < 2 || form.title.trim().length > 80)
    errors.title = 'اكتب اسم من 2 إلى 80 حرف.';
  if (form.kind === 'APPOINTMENT' && !form.dueAt) errors.dueAt = 'اختار تاريخ ووقت الميعاد.';
  else if (form.dueAt && !Number.isFinite(new Date(form.dueAt).getTime()))
    errors.dueAt = 'راجع التاريخ والوقت.';
  if (form.amount.trim()) {
    const amount = parsePounds(form.amount);
    if (amount === null || amount > 1_000_000_000_000)
      errors.amount = 'اكتب مبلغ موجب لحد 10 مليار.';
    if (!/^[A-Z]{3}$/.test(form.currency)) errors.currency = 'اختار العملة.';
  }
  return errors;
}

export function formBody(form: OrganizerForm, original?: OrganizerItem): OrganizerInput {
  const amount = form.amount.trim() ? parsePounds(form.amount) : null;
  return {
    title: form.title.trim(),
    kind: form.kind,
    priority: form.priority,
    dueAt: form.dueAt
      ? original?.dueAt && toLocalInput(original.dueAt) === form.dueAt
        ? original.dueAt
        : new Date(form.dueAt).toISOString()
      : null,
    amount,
    currency: amount === null ? null : form.currency,
  };
}

export function changedFields(
  body: OrganizerInput,
  original: OrganizerItem,
): Partial<OrganizerInput> {
  return Object.fromEntries(
    (Object.keys(body) as (keyof OrganizerInput)[])
      .filter((key) => body[key] !== original[key])
      .map((key) => [key, body[key]]),
  );
}
