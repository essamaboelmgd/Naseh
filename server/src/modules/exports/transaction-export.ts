import { strToU8, zipSync } from 'fflate';

const HEADERS = [
  'Date',
  'Type',
  'Account',
  'To account',
  'Category',
  'Title',
  'Note',
  'Amount',
  'Currency',
  'To amount',
  'To currency',
  'Fee',
];

export function minorText(value: bigint): string {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;
  return `${sign}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

export interface ExportRow {
  occurredAt: Date;
  type: string;
  amount: bigint;
  toAmount: bigint | null;
  fee: bigint;
  title: string | null;
  note: string | null;
  account: { name: string; currency: string };
  toAccount: { name: string; currency: string } | null;
  category: { name: string } | null;
}

function cells(row: ExportRow): string[] {
  return [
    row.occurredAt.toISOString(),
    row.type,
    row.account.name,
    row.toAccount?.name ?? '',
    row.category?.name ?? '',
    row.title ?? '',
    row.note ?? '',
    minorText(row.amount),
    row.account.currency,
    row.toAmount === null ? '' : minorText(row.toAmount),
    row.toAccount?.currency ?? '',
    minorText(row.fee),
  ];
}

function csvCell(value: string, numeric: boolean): string {
  // Spreadsheet programs may interpret untrusted labels as formulas.
  const trimmed = value.trimStart();
  const first = Array.from(value).find(
    (character) => (character.codePointAt(0) ?? 0) >= 32 && character.trim() !== '',
  );
  const unsafe =
    (first !== undefined && /^[=+\-@]/u.test(first)) ||
    (value.length > 0 && (value.codePointAt(0) ?? 0) < 32) ||
    /^[=+\-@]/u.test(trimmed);
  const safe = !numeric && unsafe ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function xmlText(value: string): string {
  const valid = Array.from(value)
    .filter((character) => {
      const code = character.codePointAt(0) ?? 0;
      return (
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 32 && code !== 0xfffe && code !== 0xffff)
      );
    })
    .join('');
  return valid
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function exportTransactions(rows: ExportRow[], format: 'csv' | 'xlsx'): Buffer {
  const table = [HEADERS, ...rows.map(cells)];
  if (format === 'csv') {
    const lines = table.map((row, index) =>
      row
        .map((value, column) => csvCell(value, index > 0 && [7, 9, 11].includes(column)))
        .join(','),
    );
    return Buffer.from(`\ufeff${lines.join('\r\n')}\r\n`, 'utf8');
  }
  const sheet = table
    .map(
      (row, index) =>
        `<row r="${index + 1}">${row.map((value) => `<c t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`).join('')}</row>`,
    )
    .join('');
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    'xl/worksheets/sheet1.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheet}</sheetData></worksheet>`,
    ),
  };
  return Buffer.from(zipSync(files));
}
