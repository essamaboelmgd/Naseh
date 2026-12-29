import type { CreateSplit, PreviewSplit } from '@/lib/api/client';
import { fromDateKey, isDateKey, todayKey } from '@/lib/date-key';
import { parsePounds } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

export type SplitMethod = CreateSplit['method'];

export interface ParticipantDraft {
  key: string;
  name: string;
  personId: string | null;
  isMe: boolean;
}

export interface ItemDraft {
  key: string;
  name: string;
  price: string;
  quantity: string;
  /** Participant keys. */
  assignees: string[];
}

export interface SplitFormState {
  title: string;
  date: string;
  method: SplitMethod;
  /** The bill before tax and service, for an equal split. */
  amount: string;
  taxPercent: string;
  servicePercent: string;
  participants: ParticipantDraft[];
  items: ItemDraft[];
  paidByMe: boolean;
  accountId: string;
  categoryId: string;
  createPeople: boolean;
}

export type SplitFormErrors = Partial<
  Record<
    'title' | 'date' | 'amount' | 'taxPercent' | 'servicePercent' | 'participants' | 'items',
    string
  >
>;

export const ME_KEY = 'me';
export const ME_NAME = 'أنا';
export const MAX_PERCENT = 30;
const MAX_QUANTITY = 100;
const MIN_PARTICIPANTS = 2;
const NOON = 12;

let counter = 0;
export const nextKey = (prefix: string) => `${prefix}${(counter += 1)}`;

export const newItem = (assignees: string[]): ItemDraft => ({
  key: nextKey('i'),
  name: '',
  price: '',
  quantity: '1',
  assignees,
});

export function initialSplitState(now = new Date()): SplitFormState {
  const me: ParticipantDraft = { key: ME_KEY, name: ME_NAME, personId: null, isMe: true };
  return {
    title: '',
    date: todayKey(now),
    method: 'EQUAL',
    amount: '',
    taxPercent: '',
    servicePercent: '',
    participants: [me],
    items: [newItem([ME_KEY])],
    paidByMe: true,
    accountId: '',
    categoryId: '',
    createPeople: true,
  };
}

const toLatinDigits = (text: string) =>
  text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)).replace('٫', '.');

/** "" is zero; otherwise 0 to 30 with at most two decimals. Null when it is not a percentage. */
export function parsePercent(text: string): number | null {
  const normalized = toLatinDigits(text.trim());
  if (normalized === '') return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value <= MAX_PERCENT ? value : null;
}

const wholeNumber = (text: string) => {
  const normalized = toLatinDigits(text.trim());
  return /^\d+$/.test(normalized) ? Number(normalized) : null;
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function addParticipant(
  state: SplitFormState,
  name: string,
  personId: string | null = null,
): SplitFormState {
  const trimmed = name.trim();
  if (trimmed === '' || state.participants.some((entry) => sameName(entry.name, trimmed))) {
    return state;
  }
  const participant: ParticipantDraft = {
    key: nextKey('p'),
    name: trimmed,
    personId,
    isMe: false,
  };
  return { ...state, participants: [...state.participants, participant] };
}

/** Removes a participant everywhere; the user themselves cannot be removed. */
export function removeParticipant(state: SplitFormState, key: string): SplitFormState {
  if (key === ME_KEY) return state;
  return {
    ...state,
    participants: state.participants.filter((entry) => entry.key !== key),
    items: state.items.map((item) => ({
      ...item,
      assignees: item.assignees.filter((assignee) => assignee !== key),
    })),
  };
}

export function toggleAssignee(item: ItemDraft, key: string): ItemDraft {
  const assignees = item.assignees.includes(key)
    ? item.assignees.filter((entry) => entry !== key)
    : [...item.assignees, key];
  return { ...item, assignees };
}

export function validateSplit(state: SplitFormState, now = new Date()): SplitFormErrors {
  const errors: SplitFormErrors = {};
  if (state.title.trim() === '')
    errors.title = say(
      'اكتب اسم للحساب، مثلاً «عشا الجمعة».',
      'Enter a bill name, such as “Friday dinner”.',
    );
  if (!isDateKey(state.date)) errors.date = say('اختار تاريخ صح.', 'Choose a valid date.');
  else if (state.date > todayKey(now))
    errors.date = say('التاريخ ده لسه مجاش.', 'This date is in the future.');
  if (parsePercent(state.taxPercent) === null)
    errors.taxPercent = say('من 0 لـ 30%.', 'Enter a value from 0 to 30%.');
  if (parsePercent(state.servicePercent) === null)
    errors.servicePercent = say('من 0 لـ 30%.', 'Enter a value from 0 to 30%.');
  if (state.participants.length < MIN_PARTICIPANTS) {
    errors.participants = say('ضيف شخص واحد على الأقل غيرك.', 'Add at least one other person.');
  }
  if (state.method === 'EQUAL') {
    if (parsePounds(state.amount) === null)
      errors.amount = say('اكتب مبلغ الحساب.', 'Enter the bill amount.');
  } else {
    errors.items = validateItems(state);
    if (errors.items === undefined) delete errors.items;
  }
  return errors;
}

function validateItems(state: SplitFormState): string | undefined {
  if (state.items.length === 0) return say('ضيف صنف واحد على الأقل.', 'Add at least one item.');
  for (const item of state.items) {
    const quantity = wholeNumber(item.quantity);
    if (item.name.trim() === '') return say('كل صنف لازم له اسم.', 'Each item needs a name.');
    if (parsePounds(item.price) === null)
      return say(`اكتب سعر «${item.name.trim()}».`, `Enter a price for “${item.name.trim()}”.`);
    if (quantity === null || quantity < 1 || quantity > MAX_QUANTITY) {
      return say(
        `عدد «${item.name.trim()}» من 1 لـ ${String(MAX_QUANTITY)}.`,
        `Enter a quantity for “${item.name.trim()}” from 1 to ${String(MAX_QUANTITY)}.`,
      );
    }
    if (item.assignees.length === 0)
      return say(`اختار مين بياكل «${item.name.trim()}».`, `Choose who had “${item.name.trim()}”.`);
  }
  return undefined;
}

export const hasErrors = (errors: SplitFormErrors) => Object.values(errors).some(Boolean);

/** The preview is not asked for until the bill could be saved: two people and something to split. */
const MIN_PREVIEW_PARTICIPANTS = 2;

/**
 * What to send the server to price the bill while it is typed. Items that are not filled in yet
 * are left out, so a half-written bill still previews; null when there is nothing to price.
 */
export function toPreviewBody(state: SplitFormState): PreviewSplit | null {
  if (state.participants.length < MIN_PREVIEW_PARTICIPANTS) return null;
  const body: PreviewSplit = {
    method: state.method,
    taxPercent: parsePercent(state.taxPercent) ?? 0,
    servicePercent: parsePercent(state.servicePercent) ?? 0,
    participants: state.participants.map((entry) => ({
      key: entry.key,
      name: entry.name.trim() || ME_NAME,
      isMe: entry.isMe,
    })),
  };
  if (state.method === 'EQUAL') {
    const subtotal = parsePounds(state.amount);
    if (subtotal === null) return null;
    return { ...body, subtotal };
  }
  const items = state.items.flatMap((item) => {
    const price = parsePounds(item.price);
    const quantity = wholeNumber(item.quantity);
    const complete =
      price !== null && quantity !== null && quantity >= 1 && quantity <= MAX_QUANTITY;
    if (!complete || item.assignees.length === 0) return [];
    return [{ name: item.name.trim() || 'صنف', price, quantity, assignees: item.assignees }];
  });
  return items.length === 0 ? null : { ...body, items };
}

export function toCreateSplitBody(state: SplitFormState, now = new Date()): CreateSplit {
  const body: CreateSplit = {
    title: state.title.trim(),
    method: state.method,
    taxPercent: parsePercent(state.taxPercent) ?? 0,
    servicePercent: parsePercent(state.servicePercent) ?? 0,
    participants: state.participants.map((entry) => ({
      key: entry.key,
      name: entry.name.trim(),
      personId: entry.personId,
      isMe: entry.isMe,
    })),
    paidByMe: state.paidByMe,
    createPeople: state.createPeople,
  };
  if (state.date !== todayKey(now)) {
    const day = fromDateKey(state.date);
    day.setHours(NOON);
    body.occurredAt = day.toISOString();
  }
  if (state.method === 'EQUAL') body.subtotal = parsePounds(state.amount) ?? 0;
  else {
    body.items = state.items.map((item) => ({
      name: item.name.trim(),
      price: parsePounds(item.price) ?? 0,
      quantity: wholeNumber(item.quantity) ?? 1,
      assignees: item.assignees,
    }));
  }
  if (state.paidByMe && state.accountId) body.accountId = state.accountId;
  if (state.paidByMe && state.categoryId) body.categoryId = state.categoryId;
  return body;
}
