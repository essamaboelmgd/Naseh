import { currencyLabel } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Bell, CalendarDays, Check, Clock, ListTodo, Wallet } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { MutationError } from '@/features/finance/MutationError';
import { ApiError, messageFor } from '@/lib/api/client';
import { formatPiastres, formatTime } from '@/lib/format';
import { useOrganizerActions, useOrganizerItems, type OrganizerItem } from './organizer-api';
import { dueLabel, googleCalendarUrl, groupItems, nextAppointment } from './organizer-dates';
import { OrganizerDialog } from './OrganizerDialog';
import { OrganizerGroup } from './OrganizerGroup';
import { OrganizerReminderDialog } from './OrganizerReminderDialog';

export function OrganizerPage() {
  const { t: tr, dir } = useTranslation();
  const query = useOrganizerItems();
  const { update, reserve } = useOrganizerActions();
  const [dialog, setDialog] = useState<{ item?: OrganizerItem } | null>(null);
  const [reminding, setReminding] = useState<OrganizerItem | null>(null);
  const now = new Date();
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;

  const items = query.data.items;
  const groups = groupItems(items, now);
  const next = nextAppointment(items, now);
  const calendarUrl = next ? googleCalendarUrl(next) : undefined;
  const edit = (item: OrganizerItem) => setDialog({ item });
  const toggle = (item: OrganizerItem) =>
    update.mutate({ id: item.id, body: { completed: !item.completed } });

  return (
    <div dir={dir} className="flex flex-col gap-5">
      <PageHeader
        title={tr('مهامك ومواعيدك')}
        description={tr('نظّم مهامك ومواعيدك في مكان واحد')}
        deskDescription
        className="mb-0!"
        action={
          <>
            {calendarUrl && (
              <a
                href={calendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass({
                  variant: 'secondary',
                  className: 'max-sm:h-9 max-sm:px-2 max-sm:text-caption',
                })}
              >
                <CalendarDays className="size-[18px]" aria-hidden />
                {tr('إضافة إلى Google Calendar')}
              </a>
            )}
            <Button data-tour="tasks" onClick={() => setDialog({})}>
              {tr('مهمة جديدة')}
            </Button>
          </>
        }
      />

      <MutationError error={update.error} />
      {reserve.error instanceof ApiError &&
      ['CONFLICT', 'VALIDATION_FAILED'].includes(reserve.error.code) ? (
        <ErrorNote message={tr('الحجز محتاج مبلغ متاح بعملة الخطة لموعد في الفترة الحالية.')} />
      ) : (
        <MutationError error={reserve.error} />
      )}
      {next?.dueAt && (
        <section
          aria-label={tr('الميعاد الجاي')}
          className="flex flex-wrap items-center justify-between gap-5 rounded-lg bg-ink-900 p-6 text-white sm:px-7"
        >
          <div className="min-w-0">
            <p className="mb-1 flex items-center gap-2 text-caption-medium text-brand-400">
              <Clock className="size-[18px]" aria-hidden />
              {tr('الميعاد الجاي ·')} {dueLabel(next.dueAt, now, true)}
            </p>
            <button
              type="button"
              onClick={() => edit(next)}
              className="text-start text-h1 text-white hover:underline"
            >
              {next.title}
            </button>
            {next.amount !== null && next.currency && (
              <>
                <p className="mt-1 text-body text-ink-400">
                  {tr('مبلغ متوقع')} {formatPiastres(next.amount, currencyLabel(next.currency))}
                </p>
                <p className="mt-1 text-caption text-ink-400">
                  {next.reserved ? `${tr('المبلغ محجوز في خطة الصرف.')} ` : ''}
                  {tr('الحجز بيخصص المبلغ في خطة الصرف من غير ما يغيّر أرصدة الحسابات.')}
                </p>
              </>
            )}
            {next.remindAt && (
              <p className="mt-1 text-caption text-ink-400">
                {tr('التذكير ·')} {dueLabel(next.remindAt, now)} · {formatTime(next.remindAt)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="brand"
              icon={<Check />}
              disabled={update.isPending || reserve.isPending}
              onClick={() => toggle(next)}
            >
              {tr('خلصت')}
            </Button>
            {next.amount !== null && next.currency && (
              <Button
                variant="secondary"
                icon={<Wallet />}
                loading={reserve.isPending}
                disabled={update.isPending || reserve.isPending}
                onClick={() => reserve.mutate({ id: next.id, reserved: !next.reserved })}
              >
                {next.reserved ? tr('فك الحجز') : tr('احجز المبلغ')}
              </Button>
            )}
            <Button
              variant="secondary"
              icon={<Bell />}
              disabled={update.isPending || reserve.isPending}
              onClick={() => setReminding(next)}
            >
              {next.remindAt ? tr('عدّل التذكير') : tr('فكّرني')}
            </Button>
          </div>
        </section>
      )}

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ListTodo className="size-6" />}
            title={tr('لسه مفيش مهام أو مواعيد')}
            body={tr('ضيف مهمة أو ميعاد عشان تتابعهم هنا.')}
            action={<Button onClick={() => setDialog({})}>{tr('مهمة جديدة')}</Button>}
          />
        </Card>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['today', 'النهارده'],
              ['week', 'الأسبوع ده'],
              ['later', 'بعدين'],
            ] as const
          ).map(([key, title]) => (
            <OrganizerGroup
              key={key}
              title={tr(title)}
              items={groups[key]}
              now={now}
              busy={update.isPending || reserve.isPending}
              onEdit={edit}
              onToggle={toggle}
            />
          ))}
        </div>
      )}
      {dialog && <OrganizerDialog {...dialog} onClose={() => setDialog(null)} />}
      {reminding && <OrganizerReminderDialog item={reminding} onClose={() => setReminding(null)} />}
    </div>
  );
}
