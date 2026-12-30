import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { useAudit } from './hooks';
import { ACTION_LABELS } from './labels';
import { Pager } from './parts/Pager';

/** What the entry was about: a plan's name, a code, a blocked number or a reason. */
function subject(details: unknown): string | null {
  if (typeof details !== 'object' || details === null) return null;
  const found = ['name', 'code', 'title', 'value', 'reason']
    .map((key) => (details as Record<string, unknown>)[key])
    .find((value) => typeof value === 'string' && value !== '');
  return typeof found === 'string' ? found : null;
}

export function AuditPage() {
  const { t, dates } = useTranslation();
  const [page, setPage] = useState(1);
  const audit = useAudit(page);

  if (audit.isPending) return <PageSpinner />;
  if (audit.isError) return <PageError message={messageFor(audit.error)} />;

  return (
    <>
      <PageHeader
        title={t('سجل العمليات')}
        description={t('كل حاجة اتعملت من لوحة الأدمن، الأحدث الأول.')}
      />
      <Card>
        {audit.data.items.length === 0 ? (
          <p className="p-10 text-center text-body text-ink-600">{t('مفيش عمليات لسه.')}</p>
        ) : (
          <ul className="divide-y divide-line-default">
            {audit.data.items.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-4"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-body-strong">
                    {t(ACTION_LABELS[entry.action] ?? entry.action)}
                  </span>
                  <span className="text-caption text-ink-600">
                    {t('بواسطة')} {entry.actor?.name ?? t('أدمن')}
                    {subject(entry.details) && (
                      <>
                        {' · '}
                        <bdi>{subject(entry.details)}</bdi>
                      </>
                    )}
                    {entry.targetUserId && (
                      <>
                        {' · '}
                        <Link
                          to={`/admin/users/${entry.targetUserId}`}
                          className="text-brand-600 hover:underline"
                        >
                          {t('افتح المستخدم')}
                        </Link>
                      </>
                    )}
                  </span>
                </div>
                <span className="text-caption text-ink-600">
                  {`${dates.date(entry.createdAt)} · ${dates.time(entry.createdAt)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Pager {...audit.data.meta} page={page} onChange={setPage} />
    </>
  );
}
