import { say, uiLocale } from '@/lib/i18n/ui-text';

/** Egyptian Arabic words with Western digits, the way the designs write numbers. */
export const LOCALE = 'ar-EG-u-nu-latn';

const PIASTRES_PER_POUND = 100;
const activeLocale = () => (uiLocale() === 'en' ? 'en-US' : LOCALE);
const moneyFormat = () => new Intl.NumberFormat(activeLocale(), { maximumFractionDigits: 2 });
const dateFormat = () =>
  new Intl.DateTimeFormat(activeLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
const shortDate = () => new Intl.DateTimeFormat(activeLocale(), { day: 'numeric', month: 'short' });
const countFormat = () => new Intl.NumberFormat(activeLocale());

export const formatPiastres = (piastres: number, currency = say('ج.م', 'EGP')) =>
  `${moneyFormat().format(piastres / PIASTRES_PER_POUND)} ${currency}`;

/** 0.1 → "0.1%". */
export const formatPercent = (percent: number) => `${moneyFormat().format(percent)}%`;

export const formatCount = (value: number) => countFormat().format(value);

export const formatDate = (iso: string) => dateFormat().format(new Date(iso));

export const formatShortDate = (iso: string) => shortDate().format(new Date(iso));

export function daysUntil(iso: string, now = new Date()) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000));
}

export function formatPhone(e164: string | null) {
  if (!e164) return '';
  const local = e164.startsWith('+20') ? `0${e164.slice(3)}` : e164;
  return local.replace(/^(\d{3})(\d{4})(\d+)$/, '$1 $2 $3');
}

const ARABIC_DIGITS = /[٠-٩]/g;
const timeFormat = () =>
  new Intl.DateTimeFormat(activeLocale(), { hour: 'numeric', minute: '2-digit' });
const dayFormat = () =>
  new Intl.DateTimeFormat(activeLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

/** Amount without the currency, for big numbers that carry the currency separately. */
export const formatAmount = (piastres: number) =>
  moneyFormat().format(piastres / PIASTRES_PER_POUND);

/** Whole pounds, for a daily allowance where piastres would only be noise. */
export const formatWholeAmount = (piastres: number) =>
  moneyFormat().format(Math.round(piastres / PIASTRES_PER_POUND));

/** "185" or "185.5" → piastres. Returns null for anything that is not a positive amount. */
export function parsePounds(text: string): number | null {
  const normalized = text
    .trim()
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace('٫', '.');
  if (normalized.length > 18 || !/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole = '0', fraction = ''] = normalized.split('.');
  const piastres = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (piastres <= 0n || piastres > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(piastres);
}

export const toPoundsText = (piastres: number) => String(piastres / PIASTRES_PER_POUND);

/** "2:40م", with the day period attached to the time. */
export const formatTime = (iso: string) =>
  timeFormat()
    .format(new Date(iso))
    .replace(/\s(?=[\u0635\u0645]$)/, '');

const monthName = () => new Intl.DateTimeFormat(activeLocale(), { month: 'long' });
const monthTitle = () =>
  new Intl.DateTimeFormat(activeLocale(), { month: 'long', year: 'numeric' });

export const formatMonthName = (iso: string) => monthName().format(new Date(iso));

export const formatMonth = (date: Date) => monthTitle().format(date);

/** "14 ديس", the short form the tables use. */
export const formatDayShortMonth = (iso: string) =>
  `${new Date(iso).getDate()} ${formatMonthName(iso).slice(0, 3)}`;

/** "النهارده" / "امبارح" / "الأحد 14 ديسمبر". */
export function formatDay(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / 86_400_000,
  );
  if (days === 0) return say('النهارده', 'Today');
  if (days === 1) return say('امبارح', 'Yesterday');
  return dayFormat().format(date);
}

/** "الأحد 14 ديسمبر". */
export const formatWeekday = (iso: string) =>
  dayFormat().format(new Date(iso)).replace(String.fromCharCode(0x060c), '');

/** "النهارده · الأحد 14 ديسمبر", the heading over one day of transactions. */
export function formatShortDayName(iso: string, now = new Date()) {
  const label = formatDay(iso, now);
  const full = formatWeekday(iso);
  return label === say('النهارده', 'Today') || label === say('امبارح', 'Yesterday')
    ? `${label} · ${full}`
    : full;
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
  return label === say('النهارده', 'Today') || label === say('امبارح', 'Yesterday')
    ? label
    : formatDayMonth(iso);
}

const percentFormat = () => new Intl.NumberFormat(activeLocale(), { maximumFractionDigits: 2 });
const wholePercentFormat = () =>
  new Intl.NumberFormat(activeLocale(), { maximumFractionDigits: 0 });
const priceFormat = () =>
  new Intl.NumberFormat(activeLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const compactFormat = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2,
});
const BASIS_POINTS_PER_PERCENT = 100;
const COMPACT_FROM_PIASTRES = 100_000_000;

/** 420 → "4.2%". */
export const formatBp = (bp: number) => `${percentFormat().format(bp / BASIS_POINTS_PER_PERCENT)}%`;

/** 420 → "+ 4.2%", −90 → "− 0.9%", 0 → "0%". */
export function formatSignedBp(bp: number) {
  if (bp === 0) return '0%';
  return `${bp > 0 ? '+' : '−'} ${formatBp(Math.abs(bp))}`;
}

/** A share of a whole for the legend: 6732 → "67%", 40 → "<1%". */
export function formatShare(bp: number) {
  if (bp > 0 && bp < BASIS_POINTS_PER_PERCENT) return '<1%';
  return `${wholePercentFormat().format(bp / BASIS_POINTS_PER_PERCENT)}%`;
}

/** The price of one unit: "84.00", and "3.19M" once it runs into the millions of pounds. */
export function formatUnitPrice(piastres: number) {
  return piastres >= COMPACT_FROM_PIASTRES
    ? compactFormat.format(piastres / PIASTRES_PER_POUND)
    : priceFormat().format(piastres / PIASTRES_PER_POUND);
}

/** A decimal string from the API without its trailing zeros: "40.000" → "40", "0.00420000" → "0.0042". */
export function formatQuantity(quantity: string) {
  const [whole = '0', fraction = ''] = quantity.split('.');
  const trimmed = fraction.replace(/0+$/, '');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return trimmed ? `${grouped}.${trimmed}` : grouped;
}

/** "مارس 2027". */
export const formatMonthYear = (iso: string) => monthTitle().format(new Date(iso));

/**
 * Joins short details into one line. Each part is isolated, so an Arabic name
 * inside an English line, or the reverse, never reorders its neighbours.
 */
export const joinDetails = (parts: readonly (string | null | undefined | false)[]): string =>
  parts
    .filter(Boolean)
    .map((part) => `\u2068${String(part)}\u2069`)
    .join(' · ');
