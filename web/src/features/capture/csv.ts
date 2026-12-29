import type { CaptureStatement } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  function endField() {
    row.push(field);
    field = '';
    closed = false;
  }
  function endRow() {
    endField();
    if (row.some((cell) => cell.trim())) rows.push(row);
    row = [];
  }
  for (let i = 0; i < input.length; i++) {
    const char = input.charAt(i);
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else field += char;
    } else if (char === ',') endField();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      endRow();
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (closed || char === '"')
      throw new Error(
        say('علامات التنصيص في الملف مش مظبوطة.', 'The file has misplaced quotation marks.'),
      );
    else field += char;
  }
  if (quoted)
    throw new Error(
      say('علامات التنصيص في الملف مش مكتملة.', 'A quotation mark is missing from the file.'),
    );
  endRow();
  return rows;
}

export function readCsv(csv: string) {
  if (csv.length > 60_000)
    throw new Error(
      say('الملف أكبر من الحد المسموح.', 'The file is larger than the allowed limit.'),
    );
  const [headers, ...rows] = parseCsv(csv);
  if (!headers?.length || !rows.length)
    throw new Error(
      say('الملف محتاج عناوين وصف بيانات.', 'The file needs column headers and data rows.'),
    );
  if (headers.length > 50 || rows.length > 100)
    throw new Error(say('الحد الأقصى 100 صف و50 عمود.', 'The limit is 100 rows and 50 columns.'));
  if (rows.some((row) => row.length !== headers.length))
    throw new Error(
      say('عدد الأعمدة مختلف بين الصفوف.', 'Rows have different numbers of columns.'),
    );
  const find = (pattern: RegExp) => headers.findIndex((header) => pattern.test(header.trim()));
  const title = find(/^(description|name|البيان|الوصف|الاسم)$/i);
  const columns = {
    date: find(/^(date|transaction date|التاريخ|تاريخ)$/i),
    amount: find(/^(amount|المبلغ|مبلغ)$/i),
    ...(title < 0 ? {} : { title }),
  };
  return { headers, rows, columns };
}

export function validColumns(columns: CaptureStatement['columns']) {
  const indices = [
    columns.date,
    columns.amount,
    ...(columns.title === undefined ? [] : [columns.title]),
  ];
  return (
    indices.every((index) => index >= 0 && index < 50) && new Set(indices).size === indices.length
  );
}
