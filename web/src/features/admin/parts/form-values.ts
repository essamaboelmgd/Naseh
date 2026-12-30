import { parsePounds, toPoundsText } from '@/lib/format';

const pad = (value: number) => String(value).padStart(2, '0');

/** An instant as the local clock time a datetime-local field shows. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const fromLocalInput = (value: string): string | null =>
  value ? new Date(value).toISOString() : null;

/** Pounds typed by an admin, where zero is a real answer. Null when it is not an amount. */
export function piastresOf(text: string): number | null {
  return /^0+([.,]0*)?$/.test(text.trim()) ? 0 : parsePounds(text);
}

export const poundsText = (piastres: number): string =>
  piastres === 0 ? '0' : toPoundsText(piastres);

export function wholeNumber(text: string, min: number, max: number): number | null {
  const value = Number(text);
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null;
}
