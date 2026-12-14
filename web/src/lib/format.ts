const PIASTRES_PER_POUND = 100;

const moneyFormat = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDate = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' });
const countFormat = new Intl.NumberFormat('ar-EG');

export const formatPiastres = (piastres: number, currency = 'ج.م') =>
  `${moneyFormat.format(piastres / PIASTRES_PER_POUND)} ${currency}`;

export const formatCount = (value: number) => countFormat.format(value);

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

export const formatShortDate = (iso: string) => shortDate.format(new Date(iso));

export function daysUntil(iso: string, now = new Date()) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000));
}

export function formatPhone(e164: string | null) {
  if (!e164) return '';
  const local = e164.startsWith('+20') ? `0${e164.slice(3)}` : e164;
  return local.replace(/^(\d{3})(\d{4})(\d+)$/, '$1 $2 $3');
}

const ARABIC_DIGITS = /[٠-٩]/g;
const timeFormat = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('ar-EG', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Amount without the currency, for big numbers that carry the currency separately. */
export const formatAmount = (piastres: number) => moneyFormat.format(piastres / PIASTRES_PER_POUND);

/** "185" or "١٨٥٫٥" → piastres. Returns null for anything that is not a positive amount. */
export function parsePounds(text: string): number | null {
  const normalized = text
    .trim()
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace('٫', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const piastres = Math.round(Number(normalized) * PIASTRES_PER_POUND);
  return piastres > 0 ? piastres : null;
}

export const toPoundsText = (piastres: number) => String(piastres / PIASTRES_PER_POUND);

export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

/** "النهارده" / "امبارح" / "الأحد ١٤ ديسمبر". */
export function formatDay(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000,
  );
  if (days === 0) return 'النهارده';
  if (days === 1) return 'امبارح';
  return dayFormat.format(date);
}

/** Value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(iso: string) {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
