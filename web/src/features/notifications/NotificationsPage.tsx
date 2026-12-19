import { useTranslation } from '@/lib/i18n/useTranslation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageError } from '@/components/ui/Alert';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { formatDay } from '@/lib/format';
import { NotificationRows } from './NotificationRows';
import { useNotificationActions, useNotifications } from './notifications-api';

export function NotificationsPage() {
  const { t: tr } = useTranslation();
  const query = useNotifications();
  const actions = useNotificationActions();
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  const groups = new Map<string, typeof query.data.items>();
  for (const item of query.data.items) {
    const day = formatDay(item.createdAt);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader
        title={tr('الإشعارات')}
        action={
          <Button
            variant="secondary"
            disabled={!query.data.unreadCount}
            onClick={() => actions.all.mutate()}
          >
            {tr('اعتبرهم مقروئين')}
          </Button>
        }
      />
      {groups.size ? (
        [...groups].map(([day, items]) => (
          <section key={day} className="flex flex-col gap-2">
            <h2 className="text-caption-medium text-ink-600">{day}</h2>
            <Card className="p-3">
              <NotificationRows items={items} onRead={(id) => actions.read.mutate(id)} />
            </Card>
          </section>
        ))
      ) : (
        <Card className="p-6 text-caption text-ink-600">{tr('مفيش إشعارات دلوقت')}</Card>
      )}
      {(actions.read.isError || actions.all.isError) && (
        <PageError message="تعذّر تحديث الإشعارات، جرّب تاني" />
      )}
    </div>
  );
}
