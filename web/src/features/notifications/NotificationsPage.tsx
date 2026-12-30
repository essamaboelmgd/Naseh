import { useTranslation } from '@/lib/i18n/useTranslation';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageError } from '@/components/ui/Alert';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { NotificationRows } from './NotificationRows';
import { useNotificationActions, useNotifications } from './notifications-api';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { say } from '@/lib/i18n/ui-text';
import type { Notice } from './NotificationRows';

export function NotificationsPage() {
  const { t: tr, dates } = useTranslation();
  const query = useNotifications();
  const actions = useNotificationActions();
  const [deleting, setDeleting] = useState<Notice | 'read' | null>(null);
  const removal = deleting === 'read' ? actions.deleteRead : actions.deleteOne;
  const askToDelete = (target: Notice | 'read') => {
    actions.deleteOne.reset();
    actions.deleteRead.reset();
    setDeleting(target);
  };
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  const groups = new Map<string, typeof query.data.items>();
  for (const item of query.data.items) {
    const day = dates.day(item.createdAt);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <PageHeader
        title={tr('الإشعارات')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!query.data.unreadCount}
              onClick={() => actions.all.mutate()}
            >
              {tr('اعتبرهم مقروئين')}
            </Button>
            <Button
              variant="secondary"
              disabled={!query.data.items.some((item) => item.read)}
              onClick={() => askToDelete('read')}
            >
              {tr('امسح المقروء')}
            </Button>
          </div>
        }
      />
      {groups.size ? (
        [...groups].map(([day, items]) => (
          <section key={day} className="flex flex-col gap-2">
            <h2 className="text-caption-medium text-ink-600">{tr(day)}</h2>
            <Card className="p-3">
              <NotificationRows
                items={items}
                onRead={(id) => actions.read.mutate(id)}
                onDelete={askToDelete}
              />
            </Card>
          </section>
        ))
      ) : (
        <Card className="p-6 text-caption text-ink-600">{tr('مفيش إشعارات دلوقت')}</Card>
      )}
      {(actions.read.isError || actions.all.isError) && (
        <PageError message={tr('تعذّر تحديث الإشعارات، جرّب تاني')} />
      )}
      {deleting && (
        <ConfirmDialog
          title={tr(deleting === 'read' ? 'امسح المقروء' : 'امسح الإشعار')}
          confirmLabel={tr('امسح')}
          busy={removal.isPending}
          error={removal.error}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const close = { onSuccess: () => setDeleting(null) };
            if (deleting === 'read') actions.deleteRead.mutate(undefined, close);
            else actions.deleteOne.mutate(deleting.id, close);
          }}
        >
          {deleting === 'read'
            ? tr('كل الإشعارات اللي اتقرت هتتمسح نهائي.')
            : say(
                `إشعار «${deleting.title}» هيتمسح نهائي.`,
                `The notification “${deleting.title}” is deleted for good.`,
              )}
        </ConfirmDialog>
      )}
    </div>
  );
}
