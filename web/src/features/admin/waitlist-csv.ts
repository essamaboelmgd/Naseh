import type { WaitlistEntry } from '@/lib/api/client';

const BOM = '\uFEFF';
const HEADER = ['name', 'phone', 'email', 'source', 'joined_at'];
const FORMULA_START = /^[=+\-@\t\r]/;

/** Quotes a cell and defuses spreadsheet formulas typed by the person who joined. */
function cell(value: string, typedByVisitor = true) {
  const safe = typedByVisitor && FORMULA_START.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function waitlistCsv(entries: readonly WaitlistEntry[]) {
  const rows = entries.map((entry) =>
    [
      cell(entry.name),
      cell(entry.phone, false),
      cell(entry.email ?? ''),
      cell(entry.source, false),
      cell(entry.createdAt, false),
    ].join(','),
  );
  return `${BOM}${[HEADER.join(','), ...rows].join('\r\n')}\r\n`;
}
