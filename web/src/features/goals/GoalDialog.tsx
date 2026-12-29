import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Input } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import { TONE_CLASSES, TONES } from '@/features/finance/tones';
import type { Goal } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import {
  initialGoalState,
  toGoalBody,
  validateGoal,
  type GoalFormErrors,
  type GoalFormState,
} from './goal-form';
import { GOAL_ICON_KEYS, GOAL_ICON_LABEL, GOAL_ICONS } from './goal-visuals';
import { useCreateGoal, useUpdateGoal } from './hooks';

export function GoalDialog({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const mutation = goal ? update : create;
  const [state, setState] = useState<GoalFormState>(() => initialGoalState(goal));
  const [errors, setErrors] = useState<GoalFormErrors>({});

  const set = <K extends keyof GoalFormState>(key: K, value: GoalFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validateGoal(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = toGoalBody(state);
    const done = { onSuccess: onClose };
    if (goal) update.mutate({ id: goal.id, body }, done);
    else create.mutate(body, done);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={goal ? tr('تعديل الهدف') : tr('هدف جديد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {goal ? tr('احفظ') : 'ضيف الهدف'}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={tr('اسم الهدف')}
          placeholder={tr('مثلاً: مصيف الساحل')}
          value={state.name}
          error={errors.name}
          maxLength={40}
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label={tr('المبلغ المطلوب')}
            inputMode="decimal"
            placeholder="0"
            addon={tr('ج.م')}
            value={state.target}
            error={errors.target}
            onChange={(event) => {
              set('target', event.target.value);
            }}
          />
          <Input
            label={tr('هتحوّش كام في الشهر؟')}
            inputMode="decimal"
            placeholder="0"
            addon={tr('ج.م')}
            value={state.monthly}
            error={errors.monthly}
            onChange={(event) => {
              set('monthly', event.target.value);
            }}
          />
        </div>
        <DayField
          label={tr('الميعاد (اختياري)')}
          value={state.deadline}
          onChange={(value) => {
            set('deadline', value);
          }}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-caption-medium">{tr('الأيقونة')}</legend>
          <div role="group" aria-label={tr('الأيقونة')} className="flex flex-wrap gap-2">
            {GOAL_ICON_KEYS.map((key) => {
              const Icon = GOAL_ICONS[key];
              const active = state.icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={tr(GOAL_ICON_LABEL[key])}
                  aria-pressed={active}
                  onClick={() => {
                    set('icon', key);
                  }}
                  className={cn(
                    'grid size-10 place-items-center rounded-sm border',
                    active
                      ? 'border-ink-900 bg-ink-900 text-white'
                      : 'border-line-default text-ink-900 hover:border-ink-400',
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-caption-medium">{tr('اللون')}</legend>
          <div role="group" aria-label={tr('اللون')} className="flex flex-wrap gap-2">
            {TONES.map((tone) => (
              <button
                key={tone}
                type="button"
                aria-label={tone}
                aria-pressed={state.tone === tone}
                onClick={() => {
                  set('tone', tone);
                }}
                className={cn(
                  'size-8 rounded-full border-2',
                  TONE_CLASSES[tone],
                  state.tone === tone ? 'border-ink-900' : 'border-transparent',
                )}
              />
            ))}
          </div>
        </fieldset>
        <Checkbox
          label={tr('هدف ذو أولوية')}
          checked={state.priority}
          onChange={(event) => {
            set('priority', event.target.checked);
          }}
        />
        <MutationError error={mutation.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
