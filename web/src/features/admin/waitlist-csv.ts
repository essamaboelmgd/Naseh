import { GOVERNORATES } from '@/features/waitlist/governorates';
import type { WaitlistEntry } from '@/lib/api/client';

const BOM = '\uFEFF';
const FORMULA_START = /^[=+\-@\t\r]/;

const typed = (value: string | null) =>
  value && FORMULA_START.test(value) ? `'${value}` : (value ?? '');

/** Visitors type these or choose them through the link, so spreadsheet formulas are defused. */
const COLUMNS: Record<string, (entry: WaitlistEntry) => string> = {
  position: (entry) => String(entry.position),
  founder: (entry) => (entry.founder ? 'yes' : 'no'),
  name: (entry) => typed(entry.name),
  phone: (entry) => entry.phone,
  email: (entry) => typed(entry.email),
  governorate: (entry) => (entry.governorate ? GOVERNORATES[entry.governorate] : ''),
  source: (entry) => entry.source,
  utm_source: (entry) => typed(entry.utmSource),
  utm_medium: (entry) => typed(entry.utmMedium),
  utm_campaign: (entry) => typed(entry.utmCampaign),
  utm_content: (entry) => typed(entry.utmContent),
  joined_at: (entry) => entry.createdAt,
};

const quoted = (value: string) => `"${value.replaceAll('"', '""')}"`;

export function waitlistCsv(entries: readonly WaitlistEntry[]) {
  const rows = entries.map((entry) =>
    Object.values(COLUMNS)
      .map((read) => quoted(read(entry)))
      .join(','),
  );
  return `${BOM}${[Object.keys(COLUMNS).join(','), ...rows].join('\r\n')}\r\n`;
}
