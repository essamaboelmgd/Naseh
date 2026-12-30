import { DayField } from '@/components/ui/DayField';
import { addDays } from '@/lib/date-key';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { FilterTabs } from './FilterTabs';
import {
  MAX_PERIOD_DAYS,
  PERIOD_PRESETS,
  type Period,
  type PeriodChoice,
  type PeriodPreset,
} from './period';

const PRESETS = Object.keys(PERIOD_PRESETS) as PeriodPreset[];

export function PeriodPicker({
  choice,
  from,
  to,
  change,
}: Period & { choice: PeriodChoice; change: (values: Record<string, string>) => void }) {
  const { t } = useTranslation();
  const lastDay = addDays(from, MAX_PERIOD_DAYS - 1);
  return (
    <div className="mb-6 flex flex-col gap-4">
      <FilterTabs
        label={t('الفترة')}
        value={choice}
        onChange={(value) => change(value === 'custom' ? { from, to } : { period: value })}
        tabs={[
          ...PRESETS.map((value) => ({ value, label: t(PERIOD_PRESETS[value]) })),
          { value: 'custom' as const, label: t('فترة تانية') },
        ]}
      />
      {choice === 'custom' && (
        <div className="grid max-w-xl grid-cols-2 gap-3">
          <DayField
            label={t('من يوم')}
            value={from}
            max={to}
            onChange={(value) => value && change({ from: value, to })}
          />
          <DayField
            label={t('لحد يوم')}
            value={to}
            max={lastDay}
            onChange={(value) => value && change({ from: value < from ? value : from, to: value })}
          />
        </div>
      )}
    </div>
  );
}
