import type { CreateOffer } from '@/lib/api/client';

type Audience = CreateOffer['audience'];

const LABELS: Record<Audience, { label: string; explanation: string }> = {
  ALL_FREE: {
    label: 'كل اللي على المجاني',
    explanation: 'كل الناس اللي مش مشتركة دلوقتي.',
  },
  NEW_ACCOUNTS: {
    label: 'الحسابات الجديدة',
    explanation: 'اللي عمل حساب خلال مدة العرض.',
  },
  NEVER_RECORDED: {
    label: 'اللي لسه ما سجّلوش',
    explanation: 'اللي عمل حساب ولسه ما سجّلش أي عملية.',
  },
  NEW_OR_NEVER: {
    label: 'الجداد واللي ما سجّلوش',
    explanation: 'اللي عمل حساب خلال مدة العرض، أو لسه ما سجّلش أي عملية.',
  },
  FOUNDERS: {
    label: 'أول 500 في قايمة الانتظار',
    explanation: 'بيتعرفوا برقم موبايل متأكد أو إيميل متأكد. اللي ما أكّدش حاجة مش هيظهرله.',
  },
};

export const audienceOf = (audience: Audience) => LABELS[audience];
export const AUDIENCES = Object.keys(LABELS) as Audience[];
