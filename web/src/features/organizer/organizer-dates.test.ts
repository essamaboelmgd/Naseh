import { describe, expect, it } from 'vitest';
import type { OrganizerItem } from './organizer-api';
import { dueLabel, googleCalendarUrl, groupItems, nextAppointment } from './organizer-dates';
import { formBody, initialForm, validateForm } from './organizer-form';

const item = (overrides: Partial<OrganizerItem> = {}): OrganizerItem => ({
  id: '1',
  title: 'تجديد رخصة العربية',
  kind: 'APPOINTMENT',
  dueAt: '2026-12-20T11:00:00',
  priority: 'NORMAL',
  completed: false,
  amount: 125000,
  currency: 'EGP',
  reserved: false,
  remindAt: null,
  ...overrides,
});
const now = new Date(2026, 11, 19, 10);

describe('organizer dates', () => {
  it('groups overdue, upcoming and undated items without dropping completed ones', () => {
    const groups = groupItems(
      [
        item({ id: 'late', dueAt: null }),
        item({ id: 'week' }),
        item({ id: 'overdue', dueAt: '2026-12-18T12:00:00' }),
        item({ id: 'done', dueAt: '2026-12-19T09:00:00', completed: true }),
        item({ id: 'future', dueAt: '2026-12-26T00:00:00' }),
      ],
      now,
    );
    expect(groups.today.map((entry) => entry.id)).toEqual(['overdue', 'done']);
    expect(groups.week.map((entry) => entry.id)).toEqual(['week']);
    expect(groups.later.map((entry) => entry.id)).toEqual(['future', 'late']);
    expect(dueLabel('2026-12-20T11:00:00', now, true)).toMatch(/^بكرة · /);
  });

  it('selects only the next open appointment and builds a calendar template', () => {
    const next = nextAppointment(
      [
        item({ id: 'task', kind: 'TASK' }),
        item({ id: 'done', completed: true }),
        item({ id: 'later', dueAt: '2026-12-22T11:00:00' }),
        item(),
      ],
      now,
    );
    expect(next?.id).toBe('1');
    const url = new URL(googleCalendarUrl(item())!);
    expect(url.searchParams.get('text')).toBe('تجديد رخصة العربية');
    expect(url.searchParams.get('dates')).toMatch(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/);
  });
});

describe('organizer form', () => {
  it('requires a date for appointments and validates optional amounts', () => {
    const form = { ...initialForm(), title: 'ميعاد', kind: 'APPOINTMENT' as const, amount: '0' };
    const errors = validateForm(form);
    expect(typeof errors.dueAt).toBe('string');
    expect(typeof errors.amount).toBe('string');
  });

  it('converts amounts to piastres and preserves an unchanged timestamp', () => {
    const original = item({ dueAt: '2026-12-20T11:00:42' });
    const form = { ...initialForm(original), title: '  ميعاد  ', amount: '١٢٥٠٫٥٠' };
    expect(formBody(form, original)).toMatchObject({
      title: 'ميعاد',
      dueAt: original.dueAt,
      amount: 125050,
      currency: 'EGP',
    });
    expect(formBody({ ...form, kind: 'TASK', dueAt: '', amount: '' })).toMatchObject({
      dueAt: null,
      amount: null,
      currency: null,
    });
  });
});
