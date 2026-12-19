import { describe, expect, it } from 'vitest';
import { parseCsv, readCsv, validColumns } from './csv';

describe('statement CSV preview', () => {
  it('handles BOM, quoted commas, escaped quotes and multiline fields', () => {
    expect(
      parseCsv('\uFEFFdate,amount,description\r\n2026-01-01,-12,"a, ""b""\nnext"\r\n'),
    ).toEqual([
      ['date', 'amount', 'description'],
      ['2026-01-01', '-12', 'a, "b"\nnext'],
    ]);
  });

  it('suggests columns without interpreting money or dates', () => {
    const preview = readCsv('الوصف,المبلغ,التاريخ\nقهوة,-65,2026-01-01');
    expect(preview.columns).toEqual({ date: 2, amount: 1, title: 0 });
    expect(validColumns(preview.columns)).toBe(true);
    expect(validColumns({ date: 0, amount: 0 })).toBe(false);
    expect(validColumns({ date: -1, amount: 1 })).toBe(false);
  });

  it('rejects malformed or oversized previews', () => {
    expect(() => readCsv('date,amount\n"unclosed')).toThrow();
    expect(() => readCsv('date,amount\n2026-01-01')).toThrow();
    expect(() => readCsv('date,amount\n' + '2026-01-01,1\n'.repeat(101))).toThrow();
    expect(() => readCsv('x'.repeat(60_001))).toThrow();
  });
});
