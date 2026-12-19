import { describe, expect, it } from 'vitest';
import { planHighlights } from './plan-copy';

const free = {
  accounts: null,
  budgets: 3,
  goals: 2,
  holdings: 5,
  bankSenders: 1,
  aiQuestionsPerMonth: 10,
  familyMembers: 1,
  statementImport: false,
  receiptScan: false,
  exports: false,
  fullHistory: false,
};

describe('planHighlights', () => {
  it('describes free-plan quotas', () => {
    expect(planHighlights(free)).toEqual([
      '3 ميزانيات',
      '2 أهداف',
      '5 أصول استثمار',
      '1 بنك للرسايل',
      '10 سؤال لناصح في الشهر',
    ]);
  });

  it('describes unlimited plans and extra features', () => {
    const family = {
      ...free,
      budgets: null,
      goals: null,
      holdings: null,
      bankSenders: null,
      aiQuestionsPerMonth: null,
      familyMembers: 5,
      exports: true,
    };
    const lines = planHighlights(family);
    expect(lines).toContain('ميزانيات بلا حد');
    expect(lines).toContain('أصول استثمار بلا حد');
    expect(lines).toContain('تصدير Excel وPDF');
    expect(lines).toContain('لحد 5 أفراد');
  });
});
