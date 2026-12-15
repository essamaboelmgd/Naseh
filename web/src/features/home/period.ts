import { formatMonthName } from '@/lib/format';

/** The name of the month before the one this period starts in. */
export const previousMonthName = (start: string) =>
  formatMonthName(new Date(new Date(start).getTime() - 86_400_000).toISOString());
