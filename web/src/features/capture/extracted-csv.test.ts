import { describe, expect, it } from 'vitest';
import { mappedStatement } from './extracted-csv';

describe('mapped statement', () => {
  const account = { id: 'account', currency: 'EGP' };
  it('sends only explicitly mapped values without interpreting amounts', () => {
    const body = mappedStatement(
      [['private', '-65.50', '2026-01-01', 'قهوة, "صغيرة"']],
      { date: 2, amount: 1, title: 3 },
      4,
      account,
      false,
    );
    expect(body.csv).toBe('"Date","Amount","Title"\n"2026-01-01","-65.50","قهوة, ""صغيرة"""');
    expect(body.columns).toEqual({ date: 0, amount: 1, title: 2 });
    expect(body.positiveIsIncome).toBe(false);
    expect(body.csv).not.toContain('private');
  });

  it('rejects duplicate mappings, missing values and oversized rows', () => {
    expect(() => mappedStatement([['x', 'y']], { date: 0, amount: 0 }, 2, account, true)).toThrow();
    expect(() => mappedStatement([['x', '']], { date: 0, amount: 1 }, 2, account, true)).toThrow();
    expect(() =>
      mappedStatement(
        Array.from({ length: 101 }, () => ['x', 'y']),
        { date: 0, amount: 1 },
        2,
        account,
        true,
      ),
    ).toThrow();
  });
});
