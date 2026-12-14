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
