import { describe, expect, it } from 'vitest';
import {
  addAlias,
  initialPersonState,
  normalizePhone,
  toCreatePersonBody,
  validatePerson,
} from './person-form';

describe('person form', () => {
  it('turns Egyptian mobile numbers into E.164', () => {
    expect(normalizePhone('010 1234 5678')).toBe('+201012345678');
    expect(normalizePhone('٠١٢٢٣٤٥٦٧٨٩')).toBe('+201223456789');
    expect(normalizePhone('+20 10 1234 5678')).toBe('+201012345678');
    expect(normalizePhone('12345')).toBeNull();
  });

  it('needs a name of two letters and a real phone when one is given', () => {
    expect(validatePerson(initialPersonState()).name).toBeDefined();
    const ok = { ...initialPersonState(), name: 'منى' };
    expect(validatePerson(ok)).toEqual({});
    expect(validatePerson({ ...ok, phone: '123' }).phone).toBeDefined();
  });

  it('keeps aliases unique, trimmed and below the limit', () => {
    expect(addAlias(['مونا'], ' منونة ', 'منى')).toEqual(['مونا', 'منونة']);
    expect(addAlias(['مونا'], 'مونا')).toEqual(['مونا']);
    expect(addAlias([], 'منى', 'منى')).toEqual([]);
    expect(addAlias([], '  ')).toEqual([]);
    const full = Array.from({ length: 10 }, (_, index) => `ا${index}`);
    expect(addAlias(full, 'جديد')).toEqual(full);
  });

  it('sends nulls for the empty optional fields', () => {
    const body = toCreatePersonBody({ name: ' منى ', phone: '', note: ' ', aliases: ['مونا'] });
    expect(body).toEqual({ name: 'منى', phone: null, note: null, aliases: ['مونا'] });
  });
});
