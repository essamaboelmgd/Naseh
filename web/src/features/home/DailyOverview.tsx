import { useState } from 'react';
import { useBalancesHidden } from '@/features/settings/preferences';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

type DailyEntry = Dashboard['daily'][number];

export function DailyOverview({
  daily,
  currency,
}: {
  daily: readonly DailyEntry[];
  currency: string;
}) {
  const { t, dates } = useTranslation();
  const hidden = useBalancesHidden();
  const [selected, setSelected] = useState('');
  const day = daily.find((entry) => entry.date === selected) ?? daily.at(-1);
  if (!day || hidden) return null;
  return (
    <details className="w-full text-white">
      <summary className="cursor-pointer text-caption-medium underline underline-offset-4">
        {t('تفاصيل يوم بيوم')}
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <p className="text-caption">{t('قيم اليوم المختار')}</p>
        <label className="flex flex-col gap-1 text-caption-medium">
          {t('اختار اليوم')}
          <select
            value={day.date}
            onChange={(event) => setSelected(event.target.value)}
            className="min-h-11 rounded-sm border border-white/50 bg-bg-surface px-3 text-ink-900"
          >
            {daily.map((entry) => (
              <option key={entry.date} value={entry.date}>
                {dates.keyLong(entry.date)}
              </option>
            ))}
          </select>
        </label>
        <dl className="grid gap-2 sm:grid-cols-2" aria-live="polite">
          <div>
            <dt className="text-caption">{t('الدخل')}</dt>
            <dd>
              {typeof day.dayIncome === 'number' ? (
                <Money value={day.dayIncome} currency={currency} className="[&>span]:text-white" />
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-caption">{t('الصرف')}</dt>
            <dd>
              {typeof day.daySpending === 'number' ? (
                <Money
                  value={day.daySpending}
                  currency={currency}
                  className="[&>span]:text-white"
                />
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-caption">{t('الصافي')}</dt>
            <dd>
              {typeof day.dayNet === 'number' ? (
                <Money
                  value={day.dayNet}
                  signed
                  currency={currency}
                  className="[&>span]:text-white"
                />
              ) : (
                '—'
              )}
            </dd>
          </div>
        </dl>
      </div>
    </details>
  );
}
