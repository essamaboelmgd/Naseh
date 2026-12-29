import { useTranslation } from '@/lib/i18n/useTranslation';
import { StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { HoldingList } from '@/lib/api/client';
import { formatSignedBp } from '@/lib/format';
import { certificateCount } from '@/features/holdings/holding-labels';
import { say } from '@/lib/i18n/ui-text';

/** The four figures over the table: value, paid, total return and the certificates' monthly income. */
export function InvestmentStats({
  summary,
  certificates,
}: {
  summary: HoldingList['summary'];
  certificates: number;
}) {
  const { t: tr } = useTranslation();
  const certNote =
    certificates === 0
      ? say('مفيش شهادات', 'No certificates')
      : certificates === 1
        ? say('من شهادة واحدة', 'From 1 certificate')
        : say(`من ${certificateCount(certificates)}`, `From ${certificates} certificates`);
  const profitTone = summary.profit < 0 ? 'text-danger-600' : 'text-brand-600';
  return (
    <div className="grid grid-cols-2 items-start gap-5 lg:grid-cols-4">
      <StatPanel label={tr('قيمة استثماراتك')}>
        <Money value={summary.value} size="l" />
      </StatPanel>
      <StatPanel label={tr('اللي دفعته')}>
        <Money value={summary.invested} size="l" />
      </StatPanel>
      <StatPanel
        label={tr('العائد الكلي')}
        note={
          summary.profitBp === null ? undefined : (
            <span dir="ltr">{formatSignedBp(summary.profitBp)}</span>
          )
        }
        noteClassName={profitTone}
      >
        <Money
          value={summary.profit}
          size="l"
          signed
          className={summary.profit < 0 ? 'text-danger-600' : ''}
        />
      </StatPanel>
      <StatPanel label={tr('عائد شهري ثابت')} note={certNote}>
        <Money value={summary.monthlyFixedIncome} size="l" />
      </StatPanel>
    </div>
  );
}
