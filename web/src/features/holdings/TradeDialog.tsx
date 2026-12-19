import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { MutationError } from '@/features/finance/MutationError';
import type { Holding } from '@/lib/api/client';
import {
  initialTradeState,
  toTradeBody,
  validateTrade,
  type TradeFormErrors,
  type TradeFormState,
} from './holding-form';
import { holdingTitle, quantityLabel } from './holding-labels';
import { useTrade } from './hooks';
import { TradeAccountField } from './TradeAccountField';

const PRICE_MODES = [
  { value: 'UNIT', label: 'سعر الوحدة' },
  { value: 'TOTAL', label: 'الإجمالي' },
] as const;

/** Records a purchase or a sale of a gold, stock or crypto holding. */
export function TradeDialog({
  holding,
  type,
  onClose,
}: {
  holding: Holding;
  type: 'BUY' | 'SELL';
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const trade = useTrade(type);
  const buying = type === 'BUY';
  const [state, setState] = useState<TradeFormState>(() => initialTradeState(holding));
  const [errors, setErrors] = useState<TradeFormErrors>({});
  const [accountId, setAccountId] = useState('');

  const set = <K extends keyof TradeFormState>(key: K, value: TradeFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validateTrade(holding, state);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = toTradeBody(holding, state);
    trade.mutate(
      { id: holding.id, body: { ...body, ...(accountId ? { accountId } : {}) } },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${buying ? 'اشتريت' : 'بعت'} ${holdingTitle(holding)}`}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={trade.isPending} onClick={submit}>
            {buying ? 'سجّل الشراء' : 'سجّل البيع'}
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
          label={buying ? 'الكمية اللي اشتريتها' : 'الكمية اللي بعتها'}
          hint={buying ? undefined : `معاك ${quantityLabel(holding)}`}
          inputMode="decimal"
          placeholder="0"
          value={state.quantity}
          error={errors.quantity}
          onChange={(event) => {
            set('quantity', event.target.value);
          }}
        />
        <Segmented
          block
          label="طريقة كتابة السعر"
          value={state.priceMode}
          options={PRICE_MODES}
          onChange={(value) => {
            set('priceMode', value);
          }}
        />
        <Input
          label={state.priceMode === 'UNIT' ? tr('سعر الوحدة') : 'إجمالي المبلغ'}
          inputMode="decimal"
          placeholder="0"
          addon="ج.م"
          value={state.price}
          error={errors.price}
          onChange={(event) => {
            set('price', event.target.value);
          }}
        />
        <TradeAccountField value={accountId} onChange={setAccountId} selling={!buying} />
        <DayField
          label={tr('التاريخ')}
          value={state.day}
          onChange={(value) => {
            set('day', value);
          }}
        />
        <MutationError error={trade.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
