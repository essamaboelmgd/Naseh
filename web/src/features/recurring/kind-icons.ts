import { CalendarClock, Repeat, ReceiptText, type LucideIcon } from 'lucide-react';
import type { Recurring } from '@/lib/api/client';
import type { Tone } from '@/features/finance/tones';

export const KIND_ICON: Record<Recurring['kind'], LucideIcon> = {
  BILL: ReceiptText,
  SUBSCRIPTION: Repeat,
  INSTALLMENT: CalendarClock,
};

export const KIND_TONE: Record<Recurring['kind'], Tone> = {
  BILL: 'amber',
  SUBSCRIPTION: 'violet',
  INSTALLMENT: 'blue',
};
