import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { MAX_AMOUNT } from '../../lib/money.js';
import { parseDateKey } from '../../lib/period.js';
import type { candidateInput, statementBody } from './capture.schemas.js';

function invalid(message: string, row?: number): never {
  throw new AppError('VALIDATION_FAILED', message, { field: 'csv', row });
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  function endField() {
    row.push(field);
    if (row.length > 50) invalid('Too many CSV columns');
    field = '';
    closed = false;
  }
  function endRow() {
    endField();
    if (row.some((cell) => cell.trim())) rows.push(row);
    if (rows.length > 101) invalid('At most 100 statement rows per import');
    row = [];
  }
  const csv = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < csv.length; i++) {
    const char = csv.charAt(i);
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else field += char;
    } else if (char === ',') endField();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && csv[i + 1] === '\n') i++;
      endRow();
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (closed || char === '"') invalid('Invalid CSV quoting', rows.length + 1);
    else field += char;
  }
  if (quoted) invalid('Unclosed CSV quote');
  endRow();
  return rows;
}

export function statementCandidates(input: z.output<typeof statementBody>) {
  const [header, ...rows] = parseCsv(input.csv);
  const { date, amount, title } = input.columns;
  const columns = [date, amount, ...(title === undefined ? [] : [title])];
  if (
    !header ||
    !rows.length ||
    new Set(columns).size !== columns.length ||
    columns.some((index) => index >= header.length)
  )
    invalid('Invalid CSV column mapping');
  const repeats = new Map<string, number>();
  return rows.map((row, index): z.output<typeof candidateInput> => {
    const line = index + 2;
    if (row.length !== header.length) invalid('CSV row has the wrong number of columns', line);
    const day = (row[date] ?? '').trim();
    if (!z.iso.date().safeParse(day).success || day < '1900-01-01')
      invalid('Use YYYY-MM-DD dates', line);
    const value = (row[amount] ?? '').trim();
    if (!/^[+-]?\d{1,11}(\.\d{1,2})?$/.test(value)) invalid('Use signed decimal amounts', line);
    const [whole, fraction = ''] = value.replace(/^[+-]/, '').split('.');
    const piastres = BigInt(whole ?? '0') * 100n + BigInt(fraction.padEnd(2, '0'));
    if (piastres <= 0n || piastres > BigInt(MAX_AMOUNT)) invalid('Amount out of range', line);
    const type = value.startsWith('-') === input.positiveIsIncome ? 'EXPENSE' : 'INCOME';
    const name = title === undefined ? undefined : (row[title] ?? '').trim() || undefined;
    if (name && name.length > 60) invalid('Title exceeds 60 characters', line);
    const key = JSON.stringify([day, type, piastres.toString(), name ?? '']);
    const occurrence = (repeats.get(key) ?? 0) + 1;
    repeats.set(key, occurrence);
    return {
      source: 'STATEMENT',
      type,
      amount: Number(piastres),
      currency: input.currency,
      accountId: input.accountId,
      occurredAt: parseDateKey(day).toISOString(),
      title: name,
      externalId:
        'csv:' + createHash('sha256').update(key).digest('hex') + ':' + String(occurrence),
    };
  });
}
