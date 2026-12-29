import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function normalizeMobile(input: string, defaultCountry = 'EG' as const): string | null {
  const parsed = parsePhoneNumberFromString(input, defaultCountry);
  if (!parsed?.isValid()) return null;
  const type = parsed.getType();
  if (type !== 'MOBILE' && type !== 'FIXED_LINE_OR_MOBILE') return null;
  return parsed.number;
}

const EGYPTIAN_MOBILE = /^\+201[0125]\d{8}$/;

/** New people join with an Egyptian mobile only: 010, 011, 012 or 015. */
export function normalizeEgyptianMobile(input: string): string | null {
  const phone = normalizeMobile(input);
  return phone && EGYPTIAN_MOBILE.test(phone) ? phone : null;
}
