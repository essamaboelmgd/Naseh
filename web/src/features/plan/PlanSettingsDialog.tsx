import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import type { FinancialPlan } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import {
  initialPlanState,
  toPlanBody,
  validatePlan,
  type PlanFormErrors,
  type PlanFormState,
} from './plan-form';
import { useUpdatePlan } from './hooks';
import { STRATEGY_NOTE, STRATEGY_TITLE, splitLabel } from './plan-text';

export function PlanSettingsDialog({
  plan,
  onClose,
}: {
  plan: FinancialPlan;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const update = useUpdatePlan();
  const [state, setState] = useState<PlanFormState>(() => initialPlanState(plan.settings));
  const [errors, setErrors] = useState<PlanFormErrors>({});

  const set = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validatePlan(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    update.mutate(toPlanBody(state), { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr('عدّل الخطة')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={update.isPending} onClick={submit}>
            {tr('احفظ')}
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
        <div role="radiogroup" aria-label={tr('الاستراتيجية')} className="flex flex-col gap-2.5">
          {plan.strategies.map((strategy) => {
            const active = state.strategy === strategy.code;
            return (
              <button
                key={strategy.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  set('strategy', strategy.code);
                }}
                className={cn(
                  'flex flex-col gap-0.5 rounded-field border p-4 text-start',
                  active ? 'border-brand-500 bg-brand-50' : 'border-line-default',
                )}
              >
                <span className="text-body-strong">
                  {strategy.code === 'RULE_50_30_20' ? (
                    <bdi dir="ltr">{splitLabel(strategy.split)}</bdi>
                  ) : (
                    STRATEGY_TITLE[strategy.code]
                  )}
                </span>
                <span className="text-caption text-ink-600">
                  {tr(STRATEGY_NOTE[strategy.code])}
                </span>
              </button>
            );
          })}
        </div>
        <label className="flex min-h-11 items-center gap-3 text-body-strong">
          <input
            type="checkbox"
            checked={state.custom}
            onChange={(event) => {
              set('custom', event.target.checked);
              setErrors((current) => ({ ...current, allocation: undefined }));
            }}
            className="size-5 accent-brand-600"
          />
          {tr('تخصيص نسب الخطة')}
        </label>
        {state.custom && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['essentials', 'ضروريات'],
                  ['wants', 'رغبات'],
                  ['savings', 'ادخار'],
                ] as const
              ).map(([key, label]) => (
                <Input
                  key={key}
                  label={tr(label)}
                  inputMode="numeric"
                  addon="%"
                  value={state[key]}
                  onChange={(event) => {
                    set(key, event.target.value);
                    setErrors((current) => ({ ...current, allocation: undefined }));
                  }}
                />
              ))}
            </div>
            {errors.allocation && (
              <p role="alert" className="text-caption text-danger-500">
                {tr(errors.allocation)}
              </p>
            )}
          </div>
        )}
        {state.strategy === 'PAY_YOURSELF_FIRST' && !state.custom && (
          <Input
            label={tr('نسبة الادخار')}
            inputMode="numeric"
            addon="%"
            value={state.savingsPercent}
            error={errors.savingsPercent}
            onChange={(event) => {
              set('savingsPercent', event.target.value);
            }}
          />
        )}
        <Input
          label={tr('نسبة الاستثمار من الادخار')}
          inputMode="numeric"
          addon="%"
          value={state.investmentPercent}
          error={errors.investmentPercent}
          onChange={(event) => {
            set('investmentPercent', event.target.value);
          }}
        />
        <Input
          label={tr('المرتب المتوقع (اختياري)')}
          hint={tr('سيبه فاضي وناصح هيحسبه من دخلك.')}
          inputMode="decimal"
          addon={tr('ج.م')}
          value={state.expectedIncome}
          error={errors.expectedIncome}
          onChange={(event) => {
            set('expectedIncome', event.target.value);
          }}
        />
        <Input
          label={tr('صندوق الطوارئ يغطي كام شهر؟')}
          inputMode="numeric"
          addon={tr('شهور')}
          value={state.emergencyMonths}
          error={errors.emergencyMonths}
          onChange={(event) => {
            set('emergencyMonths', event.target.value);
          }}
        />
        <MutationError error={update.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
