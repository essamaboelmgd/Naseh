import type { CaptureStatement } from '@/lib/api/client';
import { validColumns } from './csv';
import { say } from '@/lib/i18n/ui-text';

export function mappedStatement(
  rows: string[][],
  columns: CaptureStatement['columns'],
  width: number,
  account: { id: string; currency: string },
  positiveIsIncome: boolean,
): CaptureStatement {
  const selected = [
    columns.date,
    columns.amount,
    ...(columns.title === undefined ? [] : [columns.title]),
  ];
  if (
    !validColumns(columns) ||
    selected.some((index) => index >= width) ||
    !rows.length ||
    rows.length > 100 ||
    width > 50 ||
    rows.some(
      (row) => row.length !== width || !row[columns.date]?.trim() || !row[columns.amount]?.trim(),
    )
  ) {
    throw new Error(
      say(
        'راجع الأعمدة والصفوف. كل صف محتاج تاريخ ومبلغ.',
        'Check the columns and rows. Each row needs a date and amount.',
      ),
    );
  }
  const encode = (cell: string) => `"${cell.replace(/"/g, '""')}"`;
  const header = ['Date', 'Amount', ...(columns.title === undefined ? [] : ['Title'])];
  const mapped = rows.map((row) => [
    row[columns.date] ?? '',
    row[columns.amount] ?? '',
    ...(columns.title === undefined ? [] : [row[columns.title] ?? '']),
  ]);
  const csv = [header, ...mapped].map((row) => row.map(encode).join(',')).join('\n');
  if (csv.length > 60_000)
    throw new Error(
      say('البيانات أكبر من الحد المسموح للاستيراد.', 'The data exceeds the import limit.'),
    );
  return {
    csv,
    accountId: account.id,
    currency: account.currency,
    columns: { date: 0, amount: 1, ...(columns.title === undefined ? {} : { title: 2 }) },
    positiveIsIncome,
  };
}
