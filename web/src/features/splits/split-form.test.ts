import { describe, expect, it } from 'vitest';
import { previewSplit } from './split-math';
import {
  addParticipant,
  initialSplitState,
  newItem,
  parsePercent,
  previewOf,
  removeParticipant,
  toCreateSplitBody,
  toggleAssignee,
  validateSplit,
  type SplitFormState,
} from './split-form';

const now = new Date(2026, 11, 14, 10);

function dinner(overrides: Partial<SplitFormState> = {}): SplitFormState {
  let state = initialSplitState(now);
  state = addParticipant(state, 'أحمد');
  state = addParticipant(state, 'سارة');
  return { ...state, title: 'عشا', amount: '900', ...overrides };
}

describe('split math', () => {
  it('divides an equal split and hands the spare piastres to the first people', () => {
    const preview = previewSplit({
      participantCount: 3,
      subtotal: 10_000,
      items: null,
      taxPercent: 0,
      servicePercent: 0,
    });
    expect(preview.shares).toEqual([3334, 3333, 3333]);
    expect(preview.shares.reduce((a, b) => a + b)).toBe(10_000);
  });

  it('adds tax and service on top, and every share still sums to the total', () => {
    const preview = previewSplit({
      participantCount: 3,
      subtotal: 90_000,
      items: null,
      taxPercent: 14,
      servicePercent: 12,
    });
    expect(preview).toMatchObject({ tax: 12_600, service: 10_800, total: 113_400 });
    expect(preview.shares).toEqual([37_800, 37_800, 37_800]);
  });

  it('scales each person’s items with the charges and keeps the sum exact', () => {
    const preview = previewSplit({
      participantCount: 2,
      subtotal: 0,
      items: [
        { price: 10_000, quantity: 1, assignees: [0] },
        { price: 5_001, quantity: 1, assignees: [0, 1] },
        { price: 3_333, quantity: 2, assignees: [1] },
      ],
      taxPercent: 14,
      servicePercent: 12,
    });
    expect(preview.subtotal).toBe(21_667);
    expect(preview.shares.reduce((a, b) => a + b)).toBe(preview.total);
    expect(preview.shares[0]).toBeGreaterThan(preview.shares[1] ?? 0);
  });

  it('copes with no participants or items assigned to nobody', () => {
    expect(
      previewSplit({
        participantCount: 0,
        subtotal: 100,
        items: null,
        taxPercent: 0,
        servicePercent: 0,
      }).shares,
    ).toEqual([]);
    expect(
      previewSplit({
        participantCount: 2,
        subtotal: 0,
        items: [{ price: 100, quantity: 1, assignees: [] }],
        taxPercent: 0,
        servicePercent: 0,
      }).shares,
    ).toEqual([0, 0]);
  });
});

describe('split form', () => {
  it('starts with only the user in it, so a bill needs someone else', () => {
    const state = initialSplitState(now);
    expect(state.participants).toEqual([{ key: 'me', name: 'أنا', personId: null, isMe: true }]);
    const errors = validateSplit(state, now);
    expect(Object.keys(errors).sort()).toEqual(['amount', 'participants', 'title']);
  });

  it('accepts a complete equal split', () => {
    expect(validateSplit(dinner(), now)).toEqual({});
  });

  it('parses percentages with at most two decimals up to thirty', () => {
    expect(parsePercent('')).toBe(0);
    expect(parsePercent('١٤')).toBe(14);
    expect(parsePercent('12.5')).toBe(12.5);
    expect(parsePercent('12.555')).toBeNull();
    expect(parsePercent('31')).toBeNull();
    expect(parsePercent('abc')).toBeNull();
    expect(validateSplit(dinner({ taxPercent: '40' }), now).taxPercent).toBeDefined();
  });

  it('ignores a repeated name and never removes the user', () => {
    const state = dinner();
    expect(addParticipant(state, ' أحمد ')).toBe(state);
    expect(addParticipant(state, '  ')).toBe(state);
    expect(removeParticipant(state, 'me')).toBe(state);
  });

  it('validates every item and drops a removed person from the items', () => {
    const base = dinner({ method: 'ITEMS', items: [newItem(['me'])] });
    expect(validateSplit(base, now).items).toBe('كل صنف لازم له اسم.');
    const named = { ...base, items: [{ ...newItem([]), name: 'برجر', price: '100' }] };
    expect(validateSplit(named, now).items).toBe('اختار مين بياكل «برجر».');
    const ok = { ...base, items: [{ ...newItem(['me']), name: 'برجر', price: '100' }] };
    expect(validateSplit(ok, now)).toEqual({});

    const ahmed = dinner().participants[1]?.key ?? '';
    const shared = dinner({
      method: 'ITEMS',
      items: [{ ...newItem(['me', ahmed]), name: 'بيتزا', price: '200' }],
    });
    const after = removeParticipant(shared, ahmed);
    expect(after.items[0]?.assignees).toEqual(['me']);
    expect(toggleAssignee(newItem(['me']), 'me').assignees).toEqual([]);
  });

  it('previews three equal shares of 900 and builds the body for the server', () => {
    const state = dinner({ accountId: 'a1' });
    expect(previewOf(state).shares).toEqual([30_000, 30_000, 30_000]);
    const body = toCreateSplitBody(state, now);
    expect(body).toMatchObject({
      title: 'عشا',
      method: 'EQUAL',
      subtotal: 90_000,
      taxPercent: 0,
      servicePercent: 0,
      paidByMe: true,
      accountId: 'a1',
      createPeople: true,
    });
    expect(body.participants.map((entry) => entry.name)).toEqual(['أنا', 'أحمد', 'سارة']);
    expect(body.participants.filter((entry) => entry.isMe)).toHaveLength(1);
    expect(body).not.toHaveProperty('items');
    expect(body).not.toHaveProperty('occurredAt');
  });

  it('sends items instead of an amount, and no account when someone else paid', () => {
    const state = dinner({
      method: 'ITEMS',
      paidByMe: false,
      accountId: 'a1',
      date: '2026-12-10',
      items: [{ ...newItem(['me']), name: 'برجر', price: '١٥٠', quantity: '٢' }],
    });
    const body = toCreateSplitBody(state, now);
    expect(body.items).toEqual([{ name: 'برجر', price: 15_000, quantity: 2, assignees: ['me'] }]);
    expect(body).not.toHaveProperty('subtotal');
    expect(body).not.toHaveProperty('accountId');
    expect(body.occurredAt).toBeDefined();
    expect(previewOf(state).total).toBe(30_000);
  });
});
