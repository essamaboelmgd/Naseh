import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { useAudit } from './hooks';
import { ACTION_LABELS } from './labels';

export function AuditPage() {
  const { dates } = useTranslation();
  const { t: translateCopy } = useTranslation();
  const [page, setPage] = useState(1);
  const audit = useAudit(page);

  if (audit.isPending) return <PageSpinner />;
  if (audit.isError) return <PageError message={messageFor(audit.error)} />;
  const pages = Math.max(1, Math.ceil(audit.data.meta.total / audit.data.meta.pageSize));

  return (
    <>
      <PageHeader
        title={translateCopy('سجل العمليات')}
        description={translateCopy('كل حاجة اتعملت من لوحة الأدمن، الأحدث الأول.')}
      />
      <Card>
        {audit.data.items.length === 0 ? (
          <p className="p-10 text-center text-body text-ink-600">
            {translateCopy('مفيش عمليات لسه.')}
          </p>
        ) : (
          <ul className="divide-y divide-line-default">
            {audit.data.items.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-4"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-body-strong">
                    {translateCopy(ACTION_LABELS[entry.action] ?? entry.action)}
                  </span>
                  <span className="text-caption text-ink-600">
                    {translateCopy('بواسطة')} {entry.actor?.name ?? translateCopy('أدمن')}
                    {entry.targetUserId && (
                      <>
                        {' · '}
                        <Link
                          to={`/admin/users/${entry.targetUserId}`}
                          className="text-brand-600 hover:underline"
                        >
                          {translateCopy('افتح المستخدم')}
                        </Link>
                      </>
                    )}
                  </span>
                </div>
                <span className="text-caption text-ink-600">{dates.date(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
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
            {translateCopy('السابق')}
          </Button>
          <span className="tabular text-caption text-ink-600">
            {page} {translateCopy('من')} {pages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            {translateCopy('التالي')}
          </Button>
        </div>
      )}
    </>
  );
}
