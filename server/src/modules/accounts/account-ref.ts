export const accountRefSelect = {
  select: { id: true, name: true, kind: true, institution: true, last4: true, currency: true },
} as const;

interface AccountRefRow {
  id: string;
  name: string;
  kind: 'CASH' | 'BANK' | 'WALLET' | 'CREDIT_CARD' | 'SAVINGS';
  institution: string | null;
  last4: string | null;
  currency: string;
}

export function presentAccountRef(row: AccountRefRow) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    institution: row.institution,
    numberLast4: row.last4,
    currency: row.currency,
  };
}

export const presentOptionalAccountRef = (row: AccountRefRow | null) =>
  row ? presentAccountRef(row) : null;
