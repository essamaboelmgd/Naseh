import { useQuery } from '@tanstack/react-query';
import { ErrorNote } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { getAdminWaitlistSummary, messageFor, unwrap } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';

/** Visits and sign-ups per ad, so the owner sees which link brings people who join. */
export function WaitlistSummaryCard() {
  const { t } = useTranslation();
  const summary = useQuery({
    queryKey: ['admin', 'waitlist', 'summary'],
    queryFn: () => unwrap(getAdminWaitlistSummary()),
  });
  if (summary.isError) return <ErrorNote message={t(messageFor(summary.error))} />;
  if (!summary.data) return null;
  const { visits, joined, sources } = summary.data;
  return (
    <Card className="mb-5 overflow-x-auto">
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-1 px-5 pt-5 pb-3">
        <h2 className="text-h3">{t('الناس جاية منين')}</h2>
        <p className="text-body text-ink-600">
          {t('زيارات الموقع')} <b className="tabular text-ink-900">{formatCount(visits)}</b>
        </p>
        <p className="text-body text-ink-600">
          {t('سجّلوا')} <b className="tabular text-ink-900">{formatCount(joined)}</b>
        </p>
      </div>
      {sources.length > 0 && (
        <table className="w-full min-w-[480px] text-body">
          <thead className="text-caption-medium text-ink-600">
            <tr className="border-y border-line-default">
              {['المصدر', 'الحملة', 'الزيارات', 'سجّلوا'].map((label) => (
                <th key={label} className="px-5 py-3 text-start font-medium">
                  {t(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-default">
            {sources.map((row) => (
              <tr key={`${row.channel}|${row.source ?? ''}|${row.campaign ?? ''}`}>
                <td className="px-5 py-3 font-semibold">
                  <bdi>
                    {row.source ?? t(row.channel === 'mobile' ? 'تطبيق الموبايل' : 'مباشر')}
                  </bdi>
                </td>
                <td className="px-5 py-3">
                  <bdi>{row.campaign ?? '—'}</bdi>
                </td>
                <td className="tabular px-5 py-3">{formatCount(row.visits)}</td>
                <td className="tabular px-5 py-3">{formatCount(row.joined)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
