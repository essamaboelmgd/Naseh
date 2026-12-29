import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Crown, Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { getAdminWaitlist, messageFor, unwrap, type WaitlistEntry } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { PERSON_NOUN, countNoun } from '@/lib/plural';
import { GOVERNORATES } from '@/features/waitlist/governorates';
import { RemoveWaitlistEntry } from './RemoveWaitlistEntry';
import { waitlistCsv } from './waitlist-csv';
import { WaitlistSummaryCard } from './WaitlistSummaryCard';

const PAGE_SIZE = 25;
const EXPORT_PAGE_SIZE = 100;

const fetchPage = (page: number, pageSize: number) =>
  unwrap(getAdminWaitlist({ query: { page, pageSize } }));

async function fetchEveryEntry() {
  const entries: WaitlistEntry[] = [];
  for (let page = 1; ; page += 1) {
    const result = await fetchPage(page, EXPORT_PAGE_SIZE);
    entries.push(...result.items);
    if (entries.length >= result.meta.total || result.items.length === 0) return entries;
  }
}

function download(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'naseh-waitlist.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function WaitlistAdminPage() {
  const { t, dates } = useTranslation();
  const [page, setPage] = useState(1);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [removing, setRemoving] = useState<WaitlistEntry | null>(null);
  const list = useQuery({
    queryKey: ['admin', 'waitlist', 'page', page],
    queryFn: () => fetchPage(page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      download(waitlistCsv(await fetchEveryEntry()));
    } catch (error) {
      setExportError(messageFor(error));
    } finally {
      setExporting(false);
    }
  };

  if (list.isPending) return <PageSpinner />;
  if (list.isError) return <PageError message={messageFor(list.error)} />;
  const { items, meta } = list.data;
  const pages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  return (
    <>
      <PageHeader
        title={t('قايمة الانتظار')}
        description={say(
          `${countNoun(meta.total, PERSON_NOUN)} في قائمة الانتظار`,
          `${countNoun(meta.total, PERSON_NOUN)} on the waitlist`,
        )}
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={<Download aria-hidden />}
            loading={exporting}
            disabled={meta.total === 0}
            onClick={() => void exportCsv()}
          >
            {t('تصدير CSV')}
          </Button>
        }
      />
      <ErrorNote message={exportError} />
      <WaitlistSummaryCard />
      <Card className="overflow-x-auto">
        {items.length === 0 ? (
          <p className="p-10 text-center text-body text-ink-600">{t('القايمة فاضية لسه.')}</p>
        ) : (
          <table className="w-full min-w-[980px] text-start text-body">
            <thead className="text-caption-medium text-ink-600">
              <tr className="border-b border-line-default">
                <th className="px-5 py-3 text-start font-medium">{t('الترتيب')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('الاسم')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('رقم الموبايل')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('الإيميل')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('المحافظة')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('المصدر')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('الحملة')}</th>
                <th className="px-5 py-3 text-start font-medium">{t('التاريخ')}</th>
                <th className="px-5 py-3" aria-label={t('حذف')} />
              </tr>
            </thead>
            <tbody className="divide-y divide-line-default">
              {items.map((entry) => (
                <tr key={entry.id}>
                  <td className="tabular px-5 py-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      {entry.position}
                      {entry.founder && (
                        <Crown
                          role="img"
                          aria-label={t('عضو مؤسس')}
                          className="size-4 text-brand-600"
                        />
                      )}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-semibold">{entry.name}</td>
                  <td className="px-5 py-3.5" dir="ltr">
                    {entry.phone}
                  </td>
                  <td className="px-5 py-3.5" dir="ltr">
                    {entry.email ?? '—'}
                  </td>
                  <td className="px-5 py-3.5">
                    {entry.governorate ? t(GOVERNORATES[entry.governorate]) : '—'}
                  </td>
                  <td className="px-5 py-3.5">
                    <bdi>
                      {entry.utmSource ?? t(entry.source === 'web' ? 'مباشر' : 'تطبيق الموبايل')}
                    </bdi>
                  </td>
                  <td className="px-5 py-3.5">
                    <bdi>{entry.utmCampaign ?? '—'}</bdi>
                  </td>
                  <td className="px-5 py-3.5 text-ink-600">{dates.date(entry.createdAt)}</td>
                  <td className="px-3 py-1.5">
                    <button
                      type="button"
                      aria-label={`${t('حذف')} ${entry.name}`}
                      onClick={() => setRemoving(entry)}
                      className="grid size-11 place-items-center rounded-sm text-danger-600 hover:bg-danger-50"
                    >
                      <Trash2 className="size-[18px]" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {removing && <RemoveWaitlistEntry entry={removing} onClose={() => setRemoving(null)} />}
      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            {t('السابق')}
          </Button>
          <span className="tabular text-caption text-ink-600">
            {page} {t('من')} {pages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            {t('التالي')}
          </Button>
        </div>
      )}
    </>
  );
}
