import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import { formatDate, formatTime, toLocalInput } from '@/lib/format';
import { useOrganizerActions, type OrganizerItem } from './organizer-api';

export function OrganizerReminderDialog({
  item,
  onClose,
}: {
  item: OrganizerItem;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const { reminder } = useOrganizerActions();
  const [value, setValue] = useState(item.remindAt ? toLocalInput(item.remindAt) : '');
  const [error, setError] = useState<string>();
  const formId = useId();
  const submit = () => {
    const time = new Date(value).getTime();
    if (
      !Number.isFinite(time) ||
      time <= Date.now() ||
      !item.dueAt ||
      time > Date.parse(item.dueAt)
    ) {
      setError(
        say(
          'اختار وقت في المستقبل، قبل الميعاد أو وقت الميعاد نفسه.',
          'Choose a future time no later than the due time.',
        ),
      );
      return;
    }
    reminder.mutate(
      { id: item.id, remindAt: new Date(time).toISOString() },
      { onSuccess: onClose },
    );
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={tr('تذكير بالميعاد')}
      footer={
        <>
          {item.remindAt && (
            <Button
              variant="danger"
              disabled={reminder.isPending}
              onClick={() =>
                reminder.mutate({ id: item.id, remindAt: null }, { onSuccess: onClose })
              }
            >
              {tr('امسح التذكير')}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button type="submit" form={formId} loading={reminder.isPending}>
            {tr('احفظ التذكير')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <p className="text-body text-ink-600">
          {item.dueAt &&
            say(
              `ميعادك ${formatDate(item.dueAt)} · ${formatTime(item.dueAt)}`,
              `Due ${formatDate(item.dueAt)} · ${formatTime(item.dueAt)}`,
            )}
        </p>
        <Input
          label={tr('وقت التذكير')}
          type="datetime-local"
          dir="ltr"
          value={value}
          max={item.dueAt ? toLocalInput(item.dueAt) : undefined}
          error={error}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
        />
        <MutationError error={reminder.error} />
      </form>
    </Dialog>
  );
}
