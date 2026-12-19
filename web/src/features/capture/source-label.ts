import type { CaptureCandidate } from '@/lib/api/client';

const LABELS: Record<CaptureCandidate['source'], string> = {
  SMS: 'رسالة بنك',
  STATEMENT: 'كشف حساب',
  RECEIPT: 'إيصال',
  VOICE: 'صوت',
};

export const sourceLabel = (source: CaptureCandidate['source']) => LABELS[source];
