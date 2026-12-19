import { describe, expect, it } from 'vitest';
import { encodeStatement, MAX_STATEMENT_BYTES, statementFormat } from './statement-file';

describe('statement files', () => {
  it('accepts 4 MiB and rejects empty or oversized files', () => {
    expect(statementFormat({ name: 'statement.PDF', size: MAX_STATEMENT_BYTES })).toBe('PDF');
    expect(() =>
      statementFormat({ name: 'statement.xlsx', size: MAX_STATEMENT_BYTES + 1 }),
    ).toThrow();
    expect(() => statementFormat({ name: 'statement.pdf', size: 0 })).toThrow();
    expect(() => statementFormat({ name: 'statement.csv', size: 12 })).toThrow();
  });

  it('encodes a maximum-size file without overflowing the call stack or changing bytes', async () => {
    const bytes = Uint8Array.from({ length: MAX_STATEMENT_BYTES }, (_, index) => index % 256);
    const file = {
      name: 'statement.xlsx',
      size: bytes.length,
      arrayBuffer: () => Promise.resolve(bytes.buffer),
    } as File;
    const result = await encodeStatement(file);
    const decoded = atob(result.base64);
    expect(result.format).toBe('XLSX');
    expect(decoded.length).toBe(bytes.length);
    expect(bytes.every((byte, index) => decoded.charCodeAt(index) === byte)).toBe(true);
  });
});
