import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { Habit, HabitInput } from './habits-api';
import { useHabitActions } from './habits-hooks';
import { changedHabit, initialHabit, validateHabit } from './habit-form';
import { IconPicker, WeekdayPicker } from './HabitFields';

export function HabitDialog({
  habit,
  today,
  onClose,
}: {
  habit?: Habit | undefined;
  today: string;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const { create, update } = useHabitActions();
  const [form, setForm] = useState(() => initialHabit(habit, today));
  const [errors, setErrors] = useState<Partial<ReturnType<typeof validateHabit>>>({});
  const formId = useId();
  const mutation = habit ? update : create;
  const set = <K extends keyof HabitInput>(key: K, value: HabitInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const submit = () => {
    const body = { ...form, title: form.title.trim() };
    const found = validateHabit(body, today);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    if (!habit) create.mutate(body, { onSuccess: onClose });
    else {
      const changes = changedHabit(body, habit);
      if (!Object.keys(changes).length) onClose();
      else update.mutate({ id: habit.id, body: changes }, { onSuccess: onClose });
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={habit ? tr('تعديل العادة') : tr('عادة جديدة')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button type="submit" form={formId} loading={mutation.isPending}>
            {habit ? tr('احفظ') : tr('ضيف')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={tr('اسم العادة')}
          value={form.title}
          maxLength={60}
          error={errors.title}
          onChange={(event) => set('title', event.target.value)}
        />
        <IconPicker value={form.icon} onChange={(value) => set('icon', value)} />
        <WeekdayPicker
          value={form.weekdays}
          error={errors.weekdays}
          onChange={(value) => set('weekdays', value)}
        />
        <DayField
          label={tr('بدأت من يوم')}
          value={form.startsOn}
          max={today}
          error={errors.startsOn}
          onChange={(value) => set('startsOn', value)}
        />
        <MutationError error={mutation.error} />
      </form>
    </Dialog>
  );
}
