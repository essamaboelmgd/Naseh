import { AppError } from '../../lib/errors.js';
import { addLocalDays, dateKey, daysBetween, parseDateKey } from '../../lib/period.js';
import type { ReportRangeInput } from './reports.schemas.js';

export interface ReportRange {
  from: string;
  to: string;
  start: Date;
  endExclusive: Date;
  days: number;
}

export function reportRange({ from, to }: ReportRangeInput): ReportRange {
  if (from > to) throw new AppError('VALIDATION_FAILED', 'to must be on or after from');
  const start = parseDateKey(from);
  const endExclusive = addLocalDays(parseDateKey(to), 1);
  const days = daysBetween(start, endExclusive);
  if (days > 366)
    throw new AppError('VALIDATION_FAILED', 'The report range cannot exceed 366 days');
  return { from, to, start, endExclusive, days };
}

export function precedingRange(range: ReportRange) {
  const previousTo = addLocalDays(parseDateKey(range.from), -1);
  const previousFrom = addLocalDays(previousTo, -range.days + 1);
  return {
    from: dateKey(previousFrom),
    to: dateKey(previousTo),
    start: previousFrom,
    endExclusive: parseDateKey(range.from),
    days: range.days,
  };
}

export function dateColumnValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dateOnlyValue(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

export function jsonInteger(value: bigint): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number))
    throw new AppError('INTERNAL', 'A report value exceeds the safe JSON integer range');
  return number;
}

export function jsonIntegerText(value: string): number {
  return jsonInteger(BigInt(value));
}
