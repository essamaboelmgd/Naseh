import { describe, expect, it } from 'vitest';
import type { Debt } from '@/lib/api/client';
import {
  findPersonByName,
  initialDebtState,
  matchingPeople,
  toCreateDebtBody,
  toUpdateDebtBody,
  validateDebt,
} from './debt-form';

const people = [
  { id: 'p1', name: 'منى سمير', aliases: ['مونا'] },
  { id: 'p2', name: 'أحمد', aliases: [] },
];

describe('debt form', () => {
  it('asks for a person and an amount', () => {
    const state = initialDebtState();
    expect(Object.keys(validateDebt(state)).sort()).toEqual(['amount', 'person']);
    expect(validateDebt({ ...state, personName: 'منى', amount: '٥٠٠' })).toEqual({});
    expect(validateDebt({ ...state, personId: 'p1', amount: '0' }).amount).toBeDefined();
    expect(validateDebt({ ...state, personName: 'م', amount: '5' }).person).toBe(
      'الاسم لازم يكون حرفين على الأقل.',
    );
  });

  it('does not ask for the person again when editing', () => {
    expect(validateDebt({ ...initialDebtState(), amount: '10' }, true)).toEqual({});
  });

  it('rejects a due date that does not exist', () => {
    const state = { ...initialDebtState(), personId: 'p1', amount: '10', dueDate: '2026-02-30' };
    expect(validateDebt(state).dueDate).toBeDefined();
  });

  it('builds the create body in piastres and leaves the account out when there is none', () => {
    const state = {
      ...initialDebtState(undefined, { direction: 'BORROWED' }),
      personName: 'أحمد',
      amount: '١٢٥٫٥',
      dueDate: '2027-01-10',
    };
    const body = toCreateDebtBody(state, 'p2');
    expect(body).toEqual({
      personId: 'p2',
      direction: 'BORROWED',
      amount: 12_550,
      title: 'سلفة من أحمد',
      note: null,
      dueAt: '2027-01-10',
      groupName: null,
      includeInNetWorth: true,
    });
    expect(body).not.toHaveProperty('accountId');
    expect(toCreateDebtBody({ ...state, accountId: 'a1', title: ' إيجار ' }, 'p2')).toMatchObject({
      accountId: 'a1',
      title: 'إيجار',
    });
  });

  it('fills the form from a debt and sends only editable fields back', () => {
    const debt = {
      person: { id: 'p1', name: 'منى' },
      direction: 'LENT',
      amount: 50_000,
      title: 'إيجار',
      note: null,
      dueAt: null,
      account: { id: 'a1' },
      groupName: 'شغل',
      includeInNetWorth: false,
    } as Debt;
    const state = initialDebtState(debt);
    expect(state).toMatchObject({ amount: '500', accountId: 'a1', groupName: 'شغل' });
    const body = toUpdateDebtBody({ ...state, dueDate: '' });
    expect(body).toMatchObject({ amount: 50_000, dueAt: null, includeInNetWorth: false });
    expect(body).not.toHaveProperty('accountId');
    expect(body).not.toHaveProperty('direction');
  });

  it('finds people by name or alias and ignores case and spacing', () => {
    expect(findPersonByName(people, ' منى سمير ')?.id).toBe('p1');
    expect(findPersonByName(people, 'مونا')?.id).toBe('p1');
    expect(findPersonByName(people, 'سارة')).toBeUndefined();
    expect(findPersonByName(people, '  ')).toBeUndefined();
    expect(matchingPeople(people, 'مون').map((person) => person.id)).toEqual(['p1']);
    expect(matchingPeople(people, '')).toHaveLength(2);
  });
});
