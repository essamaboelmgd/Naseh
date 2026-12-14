import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function normalizeMobile(input: string, defaultCountry = 'EG' as const): string | null {
  const parsed = parsePhoneNumberFromString(input, defaultCountry);
  if (!parsed?.isValid()) return null;
  const type = parsed.getType();
  if (type !== 'MOBILE' && type !== 'FIXED_LINE_OR_MOBILE') return null;
  return parsed.number;
}
