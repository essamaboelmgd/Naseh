import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { SelectMenu } from '@/components/ui/SelectMenu';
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
        <SelectMenu
          title={t('اختار اليوم')}
          value={day.date}
          options={daily.map((entry) => ({ value: entry.date, label: dates.keyLong(entry.date) }))}
          onChange={(event) => setSelected(event.target.value)}
          className="flex h-11 items-center justify-between gap-2 rounded-sm bg-bg-surface px-3 text-body-strong text-ink-900"
        >
          {(chosen) => (
            <>
              {chosen?.label}
              <ChevronDown className="size-4 text-ink-600" aria-hidden />
            </>
          )}
        </SelectMenu>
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
