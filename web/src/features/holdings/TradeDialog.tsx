import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { MutationError } from '@/features/finance/MutationError';
import type { Holding, HoldingTrade, UpdateHoldingTrade } from '@/lib/api/client';
import { toDateKey } from '@/lib/date-key';
import { toPoundsText } from '@/lib/format';
import { ErrorNote } from '@/components/ui/Alert';
import { correctionError } from '@/features/finance/correction-error';
import {
  initialTradeState,
  toTradeBody,
  validateTrade,
  type TradeFormErrors,
  type TradeFormState,
} from './holding-form';
import { KIND_LABEL, holdingTitle, quantityLabel } from './holding-labels';
import { useTrade, useUpdateTrade } from './hooks';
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
  existing,
}: {
  holding: Holding;
  type: 'BUY' | 'SELL';
  onClose: () => void;
  existing?: HoldingTrade;
}) {
  const { t: tr } = useTranslation();
  const trade = useTrade(type);
  const update = useUpdateTrade();
  const buying = type === 'BUY';
  const [state, setState] = useState<TradeFormState>(() =>
    existing
      ? {
          quantity: existing.quantity,
          priceMode: 'TOTAL',
          price: toPoundsText(existing.amount),
          day: toDateKey(new Date(existing.occurredAt)),
        }
      : initialTradeState(holding),
  );
  const [errors, setErrors] = useState<TradeFormErrors>({});
  const [accountId, setAccountId] = useState(existing?.accountId ?? '');

  const set = <K extends keyof TradeFormState>(key: K, value: TradeFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    if (trade.isPending || update.isPending) return;
    const found = validateTrade(holding, state, existing?.amount);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = toTradeBody(holding, state);
    if (existing) {
      const changes: UpdateHoldingTrade = {};
      if (body.quantity !== existing.quantity) changes.quantity = body.quantity;
      if (state.priceMode === 'TOTAL') {
        if (body.totalAmount !== existing.amount) changes.totalAmount = body.totalAmount;
      } else if (body.unitPrice !== existing.unitPrice) changes.unitPrice = body.unitPrice;
      if ((accountId || null) !== (existing.accountId ?? null))
        changes.accountId = accountId || null;
      if (state.day !== toDateKey(new Date(existing.occurredAt)))
        changes.occurredAt = new Date(`${state.day}T12:00:00`).toISOString();
      if (Object.keys(changes).length === 0) {
        onClose();
        return;
      }
      update.mutate(
        { id: holding.id, tradeId: existing.id, body: changes },
        { onSuccess: onClose },
      );
    } else
      trade.mutate(
        { id: holding.id, body: { ...body, ...(accountId ? { accountId } : {}) } },
        { onSuccess: onClose },
      );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        existing
          ? tr('تعديل الصفقة')
          : say(
              `${buying ? 'اشتريت' : 'بعت'} ${holdingTitle(holding)}`,
              `${buying ? 'Bought' : 'Sold'} ${holding.name ?? holding.symbol ?? tr(KIND_LABEL[holding.kind])}`,
            )
      }
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={trade.isPending || update.isPending} onClick={submit}>
            {tr(existing ? 'احفظ التعديل' : buying ? 'سجّل الشراء' : 'سجّل البيع')}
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
          label={tr(buying ? 'الكمية اللي اشتريتها' : 'الكمية اللي بعتها')}
          hint={
            buying || existing
              ? undefined
              : say(
                  `معاك ${quantityLabel(holding, 'ar')}`,
                  `You have ${quantityLabel(holding, 'en')}`,
                )
          }
          inputMode="decimal"
          placeholder="0"
          value={state.quantity}
          error={errors.quantity}
          onChange={(event) => {
            set('quantity', event.target.value);
          }}
        />
        {!existing && (
          <Segmented
            block
            label={tr('طريقة كتابة السعر')}
            value={state.priceMode}
            options={PRICE_MODES.map((item) => ({ ...item, label: tr(item.label) }))}
            onChange={(value) => {
              set('priceMode', value);
            }}
          />
        )}
        <Input
          label={tr(state.priceMode === 'UNIT' ? 'سعر الوحدة' : 'إجمالي المبلغ')}
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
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
        {update.error && <ErrorNote message={correctionError(update.error)} />}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
