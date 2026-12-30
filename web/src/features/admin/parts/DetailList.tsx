import type { ReactNode } from 'react';
import { useTranslation } from '@/lib/i18n/useTranslation';

export type Detail = readonly [label: string, value: ReactNode];

export function DetailList({ rows }: { rows: readonly Detail[] }) {
  const { t } = useTranslation();
  return (
    <dl className="divide-y divide-line-default text-body">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-6 py-2.5">
          <dt className="shrink-0 text-ink-600">{t(label)}</dt>
          <dd className="min-w-0 text-end break-words">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
