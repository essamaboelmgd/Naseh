import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { MutationError } from '@/features/finance/MutationError';
import {
  toAlertBody,
  validateAlert,
  parseCost,
  type AlertFormErrors,
  type AlertFormState,
} from '@/features/holdings/holding-form';
import { useStocksOpen } from '@/features/holdings/stocks-open';
import { useCreateAlert, usePrices, useUpdateAlert } from '@/features/holdings/hooks';
import type { PriceAlert } from '@/lib/api/client';
import { formatAmount, toPoundsText } from '@/lib/format';
import { alertTitle } from './alert-text';

const KINDS = [
  { value: 'GOLD', label: 'دهب' },
  { value: 'STOCK', label: 'أسهم' },
  { value: 'CRYPTO', label: 'كريبتو' },
] as const;

const DIRECTIONS = [
  { value: 'BELOW', label: 'لو نزل تحت' },
  { value: 'ABOVE', label: 'لو طلع فوق' },
] as const;

const GOLD_SYMBOLS = [
  { value: '21', label: 'عيار 21' },
  { value: '24', label: 'عيار 24' },
  { value: '18', label: 'عيار 18' },
  { value: 'POUND', label: 'جنيه دهب' },
];

interface Props {
  alert?: PriceAlert;
  preset?: Pick<AlertFormState, 'kind' | 'symbol'>;
  onClose: () => void;
}

/** Creates a price alert, or moves the target and direction of an existing one. */
export function AlertDialog({ alert, preset, onClose }: Props) {
  const { t: tr } = useTranslation();
  const create = useCreateAlert();
  const stocksOpen = useStocksOpen();
  const update = useUpdateAlert();
  const mutation = alert ? update : create;
  const [state, setState] = useState<AlertFormState>(() => ({
    kind: alert?.kind ?? preset?.kind ?? 'GOLD',
    symbol: alert?.symbol ?? preset?.symbol ?? '21',
    direction: alert?.direction ?? 'BELOW',
    target: alert ? toPoundsText(alert.target) : '',
  }));
  const [errors, setErrors] = useState<AlertFormErrors>({});
  const prices = usePrices(state.kind);
  const current = prices.data?.prices.find((price) => price.symbol === state.symbol);

  const set = <K extends keyof AlertFormState>(key: K, value: AlertFormState[K]) => {
    setState((existing) => ({ ...existing, [key]: value }));
    setErrors((existing) => ({ ...existing, [key]: undefined }));
  };

  const submit = () => {
    const found = validateAlert(state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onClose };
    if (alert) {
      update.mutate(
        {
          id: alert.id,
          body: { direction: state.direction, target: parseCost(state.target) ?? 0 },
        },
        done,
      );
    } else {
      create.mutate(toAlertBody(state), done);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        alert
          ? say(`تعديل تنبيه ${alertTitle(alert)}`, `Edit alert ${alertTitle(alert)}`)
          : tr('تنبيه سعر جديد')
      }
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {alert ? tr('احفظ') : tr('ضيف التنبيه')}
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
        {!alert && (
          <>
            <Segmented
              block
              label={tr('نوع الأصل')}
              value={state.kind}
              options={KINDS.filter((item) => stocksOpen || item.value !== 'STOCK').map((item) => ({
                ...item,
                label: tr(item.label),
              }))}
              onChange={(kind) => {
                setState((existing) => ({
                  ...existing,
                  kind,
                  symbol: kind === 'GOLD' ? '21' : '',
                }));
              }}
            />
            {state.kind === 'GOLD' ? (
              <Select
                label={tr('الدهب')}
                options={GOLD_SYMBOLS.map((item) => ({ ...item, label: tr(item.label) }))}
                value={state.symbol}
                onChange={(event) => {
                  set('symbol', event.target.value);
                }}
              />
            ) : (
              <>
                <Input
                  label={tr('الرمز')}
                  dir="ltr"
                  placeholder={state.kind === 'STOCK' ? 'COMI' : 'BTC'}
                  list="alert-symbols"
                  value={state.symbol}
                  error={errors.symbol}
                  onChange={(event) => {
                    set('symbol', event.target.value.toUpperCase());
                  }}
                />
                <datalist id="alert-symbols">
                  {(prices.data?.prices ?? []).map((price) => (
                    <option key={price.symbol} value={price.symbol}>
                      {price.name ?? price.symbol}
                    </option>
                  ))}
                </datalist>
              </>
            )}
          </>
        )}
        <Segmented
          block
          label={tr('اتجاه التنبيه')}
          value={state.direction}
          options={DIRECTIONS.map((item) => ({ ...item, label: tr(item.label) }))}
          onChange={(direction) => {
            set('direction', direction);
          }}
        />
        <Input
          label={tr('السعر المستهدف')}
          hint={
            current
              ? say(
                  `السعر دلوقتي ${formatAmount(current.price)} ج.م`,
                  `Current price: ${formatAmount(current.price)} EGP`,
                )
              : undefined
          }
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
          value={state.target}
          error={errors.target}
          onChange={(event) => {
            set('target', event.target.value);
          }}
        />
        <MutationError error={mutation.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
