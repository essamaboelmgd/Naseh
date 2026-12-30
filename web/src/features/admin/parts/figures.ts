import { formatPercent } from '@/lib/format';

const TENTHS = 10;
const HUNDREDTHS = 100;

/** 0.1234 → "12.3%"; nothing to divide by → "—". */
export const share = (value: number | null) =>
  value === null ? '—' : formatPercent(Math.round(value * HUNDREDTHS * TENTHS) / TENTHS);

/** 2.456 → "2.46×". */
export const ratio = (value: number | null) =>
  value === null ? '—' : `${Math.round(value * HUNDREDTHS) / HUNDREDTHS}×`;
