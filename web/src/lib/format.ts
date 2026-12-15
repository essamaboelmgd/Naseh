/** Egyptian Arabic words with Western digits, the way the designs write numbers. */
export const LOCALE = 'ar-EG-u-nu-latn';

const PIASTRES_PER_POUND = 100;

const moneyFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const countFormat = new Intl.NumberFormat(LOCALE);

export const formatPiastres = (piastres: number, currency = 'ج.م') =>
  `${moneyFormat.format(piastres / PIASTRES_PER_POUND)} ${currency}`;

/** 0.1 → "0.1%". */
export const formatPercent = (percent: number) => `${moneyFormat.format(percent)}%`;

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
const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Amount without the currency, for big numbers that carry the currency separately. */
export const formatAmount = (piastres: number) => moneyFormat.format(piastres / PIASTRES_PER_POUND);

/** Whole pounds, for a daily allowance where piastres would only be noise. */
export const formatWholeAmount = (piastres: number) =>
  moneyFormat.format(Math.round(piastres / PIASTRES_PER_POUND));

/** "185" or "185.5" → piastres. Returns null for anything that is not a positive amount. */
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

/** "2:40م", with the day period attached to the time. */
export const formatTime = (iso: string) =>
  timeFormat.format(new Date(iso)).replace(/\s(?=[صم]$)/, '');

const monthName = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
const monthTitle = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

export const formatMonthName = (iso: string) => monthName.format(new Date(iso));

export const formatMonth = (date: Date) => monthTitle.format(date);

/** "14 ديس", the short form the tables use. */
export const formatDayShortMonth = (iso: string) =>
  `${new Date(iso).getDate()} ${formatMonthName(iso).slice(0, 3)}`;

/** "النهارده" / "امبارح" / "الأحد 14 ديسمبر". */
export function formatDay(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000,
  );
  if (days === 0) return 'النهارده';
  if (days === 1) return 'امبارح';
  return dayFormat.format(date);
}

/** "الأحد 14 ديسمبر". */
export const formatWeekday = (iso: string) => dayFormat.format(new Date(iso)).replace('،', '');

/** "النهارده · الأحد 14 ديسمبر", the heading over one day of transactions. */
export function formatShortDayName(iso: string, now = new Date()) {
  const label = formatDay(iso, now);
  const full = formatWeekday(iso);
  return label === 'النهارده' || label === 'امبارح' ? `${label} · ${full}` : full;
}

/** Value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(iso: string) {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** "12 ديسمبر". */
export const formatDayMonth = (iso: string) => `${new Date(iso).getDate()} ${formatMonthName(iso)}`;

/** "النهارده" / "امبارح" / "12 ديسمبر", for one-line row captions. */
export function formatRelativeDay(iso: string, now = new Date()) {
  const label = formatDay(iso, now);
  return label === 'النهارده' || label === 'امبارح' ? label : formatDayMonth(iso);
}
