import type { CreatePerson, Person, UpdatePerson } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';

export interface PersonFormState {
  name: string;
  phone: string;
  note: string;
  aliases: string[];
}

export type PersonFormErrors = Partial<Record<'name' | 'phone', string>>;

export const MAX_ALIASES = 10;
const MIN_NAME_LENGTH = 2;
const EGYPT_MOBILE = /^01[0125]\d{8}$/;

const toLatinDigits = (text: string) =>
  text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

/** "010 1234 5678" or "+20 10 1234 5678" → "+201012345678"; null when it is not a number. */
export function normalizePhone(text: string): string | null {
  const compact = toLatinDigits(text).replace(/[\s\-()]/g, '');
  if (EGYPT_MOBILE.test(compact)) return `+2${compact}`;
  if (/^\+201[0125]\d{8}$/.test(compact)) return compact;
  return null;
}

export function initialPersonState(person?: Person): PersonFormState {
  return {
    name: person?.name ?? '',
    phone: person?.phone ?? '',
    note: person?.note ?? '',
    aliases: person?.aliases ?? [],
  };
}

export function validatePerson(state: PersonFormState): PersonFormErrors {
  const errors: PersonFormErrors = {};
  if (state.name.trim().length < MIN_NAME_LENGTH)
    errors.name = say('الاسم لازم يكون حرفين على الأقل.', 'Name must be at least 2 characters.');
  if (state.phone.trim() !== '' && normalizePhone(state.phone) === null) {
    errors.phone = say('اكتب رقم موبايل مصري صح.', 'Enter a valid Egyptian mobile number.');
  }
  return errors;
}

/** Adds an alias unless it is empty, a repeat of the name, already there, or past the limit. */
export function addAlias(aliases: readonly string[], draft: string, name = ''): string[] {
  const alias = draft.trim();
  const taken = [...aliases, name].some(
    (entry) => entry.trim().toLowerCase() === alias.toLowerCase(),
  );
  if (alias === '' || taken || aliases.length >= MAX_ALIASES) return [...aliases];
  return [...aliases, alias];
}

const text = (value: string) => (value.trim() === '' ? null : value.trim());

export function toCreatePersonBody(state: PersonFormState): CreatePerson {
  return {
    name: state.name.trim(),
    phone: normalizePhone(state.phone),
    note: text(state.note),
    aliases: state.aliases,
  };
}

export const toUpdatePersonBody = (state: PersonFormState): UpdatePerson =>
  toCreatePersonBody(state);
