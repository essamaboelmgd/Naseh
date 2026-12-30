import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BellRing, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { getAdminBroadcasts, unwrap, type Broadcast } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { BroadcastForm } from './BroadcastForm';
import { AUDIENCES } from './broadcast-options';
import { governorateLabel } from './labels';
import { Pager } from './parts/Pager';
import { QueryView } from './parts/QueryView';

const PAGE_SIZE = 20;

export function BroadcastsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [writing, setWriting] = useState(false);
  const sent = useQuery({
    queryKey: ['admin', 'broadcasts', page],
    queryFn: () => unwrap(getAdminBroadcasts({ query: { page, pageSize: PAGE_SIZE } })),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title={t('إرسال إشعارات')}
        description={t('بيوصل جوه ناصح، وعلى الجهاز للي مفعّل الإشعارات.')}
        action={
          <Button onClick={() => setWriting(true)}>
            <Plus aria-hidden />
            {t('إشعار جديد')}
          </Button>
        }
      />
      <QueryView query={sent}>
        {(data) => (
          <>
            <Card className="overflow-hidden">
              {data.items.length === 0 ? (
                <EmptyState
                  icon={<BellRing aria-hidden />}
                  title={t('لسه مبعتش إشعارات')}
                  body={t('اكتب إشعار وابعته لكل الناس أو لناس تختارهم.')}
                />
              ) : (
                <ul className="divide-y divide-line-default">
                  {data.items.map((item) => (
                    <BroadcastRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </Card>
            <Pager page={page} pageSize={PAGE_SIZE} total={data.meta.total} onChange={setPage} />
          </>
        )}
      </QueryView>
      {writing && <BroadcastForm onClose={() => setWriting(false)} />}
    </>
  );
}

function BroadcastRow({ item }: { item: Broadcast }) {
  const { t, dates } = useTranslation();
  const audience =
    item.audience === 'GOVERNORATE'
      ? t(governorateLabel(item.governorate))
      : t(AUDIENCES[item.audience]);
  return (
    <li className="grid gap-x-8 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="text-body-strong break-words" dir="auto">
          {item.title}
        </p>
        <p className="text-body break-words whitespace-pre-line text-ink-600" dir="auto">
          {item.body}
        </p>
      </div>
      <div className="text-caption text-ink-600">
        <p className="text-body text-ink-900">
          {`${t('وصل لـ')} ${formatCount(item.sentCount)} · ${t('قروه')} ${formatCount(item.readCount)}`}
        </p>
        <p>{audience}</p>
        <p>{`${dates.date(item.createdAt)} · ${dates.time(item.createdAt)}`}</p>
      </div>
    </li>
  );
}
