import { describe, expect, it } from 'vitest';
import {
  addParticipant,
  initialSplitState,
  newItem,
  parsePercent,
  removeParticipant,
  toCreateSplitBody,
  toggleAssignee,
  toPreviewBody,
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

  it('builds the body for the server', () => {
    const state = dinner({ accountId: 'a1' });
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
  });
});

describe('preview body', () => {
  it('is empty until there are two people and an amount to split', () => {
    expect(toPreviewBody(initialSplitState(now))).toBeNull();
    expect(toPreviewBody(dinner({ amount: '' }))).toBeNull();
    expect(toPreviewBody({ ...dinner(), participants: [dinner().participants[0]!] })).toBeNull();
  });

  it('sends an equal split with the typed charges and nothing else to price it', () => {
    const body = toPreviewBody(dinner({ taxPercent: '14', servicePercent: '٢٫٥' }));
    expect(body).toMatchObject({
      method: 'EQUAL',
      subtotal: 90_000,
      taxPercent: 14,
      servicePercent: 2.5,
    });
    expect(body?.participants.map((entry) => entry.name)).toEqual(['أنا', 'أحمد', 'سارة']);
    expect(body).not.toHaveProperty('items');
    expect(body).not.toHaveProperty('title');
  });

  it('treats a charge that is not a valid percentage as none instead of failing', () => {
    expect(toPreviewBody(dinner({ taxPercent: '40' }))).toMatchObject({ taxPercent: 0 });
  });

  it('leaves out items that are not filled in yet, and is empty when none are', () => {
    const half = { ...newItem(['me']), name: 'برجر' };
    const done = { ...newItem(['me']), name: 'بيتزا', price: '200', quantity: '2' };
    const nobody = { ...newItem([]), name: 'مياه', price: '10' };
    expect(toPreviewBody(dinner({ method: 'ITEMS', items: [half, nobody] }))).toBeNull();
    const body = toPreviewBody(dinner({ method: 'ITEMS', items: [half, done, nobody] }));
    expect(body?.items).toEqual([{ name: 'بيتزا', price: 20_000, quantity: 2, assignees: ['me'] }]);
    expect(body).not.toHaveProperty('subtotal');
  });
});
