import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Input } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import { ApiError, type Holding, type HoldingDetail } from '@/lib/api/client';
import { toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { parseCost } from './holding-form';
import { TradeAccountField } from './TradeAccountField';
import { useDistribution, type DistributionWrite, type YieldInput } from './yield-hooks';

export type Distribution = NonNullable<HoldingDetail['yields']>[number];

export type DistributionTask =
  { action: 'record' | 'redeem' } | { action: 'correct' | 'void'; distribution: Distribution };

const TITLES: Record<DistributionTask['action'], [string, string]> = {
  record: ['تسجيل عائد فعلي', 'Record actual distribution'],
  correct: ['تعديل العائد', 'Correct distribution'],
  void: ['إلغاء العائد', 'Void distribution'],
  redeem: ['استرداد أصل الشهادة', 'Redeem certificate principal'],
};

function refusal(error: unknown) {
  const reason = error instanceof ApiError ? error.details?.reason : undefined;
  if (reason === 'EXCEEDS_PRINCIPAL')
    return say(
      'المبلغ أكبر من أصل الشهادة. سجّل العائد لوحده.',
      'This is more than the principal. Record interest separately.',
    );
  if (reason === 'EXCEEDS_VALUE')
    return say(
      'المبلغ أكبر من قيمة الشهادة بعائدها.',
      'This is more than the certificate is worth with its interest.',
    );
  if (reason === 'BEFORE_START')
    return say('التاريخ قبل بداية الأصل.', 'This date is before the investment started.');
  return null;
}

export function DistributionDialog({
  holding,
  task,
  onClose,
}: {
  holding: Holding;
  task: DistributionTask;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const save = useDistribution(holding.id);
  const previous = 'distribution' in task ? task.distribution : null;
  const redeeming = task.action === 'redeem';
  const voiding = task.action === 'void';
  const fund = holding.kind === 'FUND';
  const [amount, setAmount] = useState(previous ? toPoundsText(previous.amount) : '');
  const [value, setValue] = useState('');
  const [accountId, setAccountId] = useState(previous?.accountId ?? '');
  const [reinvested, setReinvested] = useState(previous?.disposition === 'REINVESTED');
  const [invalid, setInvalid] = useState(false);

  const build = (): DistributionWrite | null => {
    const paid = parseCost(amount, redeeming);
    const current = fund ? parseCost(value, true) : null;
    if ((!voiding && paid === null) || (fund && current === null)) return null;
    const fundValue = current === null ? {} : { manualValue: current };
    if (task.action === 'void')
      return { action: 'void', yieldId: task.distribution.id, body: fundValue };
    const account = accountId ? { accountId } : {};
    if (task.action === 'redeem')
      return { action: 'redeem', body: { amount: paid ?? 0, ...account } };
    const body: YieldInput =
      reinvested && current !== null
        ? { disposition: 'REINVESTED', amount: paid ?? 0, manualValue: current }
        : { disposition: 'CASH', amount: paid ?? 0, ...account, ...fundValue };
    return task.action === 'correct'
      ? { action: 'correct', yieldId: task.distribution.id, body }
      : { action: 'record', body };
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const write = build();
    setInvalid(!write);
    if (write) save.mutate(write, { onSuccess: onClose });
  };

  const explained = refusal(save.error);
  return (
    <Dialog open onClose={onClose} title={say(...TITLES[task.action])}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {voiding && (
          <p className="text-body">
            {tr('هيتلغي العائد ده، ولو كان داخل حساب، رصيد الحساب هيرجع من غيره.')}
          </p>
        )}
        {redeeming && (
          <p className="text-body text-ink-600">
            {tr('الشهادة هتتقفل بالاسترداد. لو سجلته غلط، تقدر ترجع فيه من صفحة الشهادة.')}
          </p>
        )}
        {!voiding && (
          <>
            {fund && !redeeming && (
              <div className="flex min-h-11 items-center">
                <Checkbox
                  label={tr('إعادة الاستثمار')}
                  checked={reinvested}
                  onChange={(event) => setReinvested(event.target.checked)}
                />
              </div>
            )}
            <Input
              label={redeeming ? tr('أصل المبلغ المسترد') : tr('العائد الفعلي')}
              inputMode="decimal"
              addon={tr('ج.م')}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            {!reinvested && <TradeAccountField value={accountId} onChange={setAccountId} selling />}
          </>
        )}
        {fund && (
          <Input
            label={tr('قيمة الصندوق الحالية المؤكدة')}
            inputMode="decimal"
            addon={tr('ج.م')}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
        <ErrorNote message={invalid ? tr('راجع المبلغ والقيمة الحالية.') : explained} />
        {!explained && <MutationError error={save.error} />}
        <div className="flex gap-2.5 [&>button]:flex-1">
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button
            type="submit"
            size="lg"
            variant={voiding ? 'danger' : 'primary'}
            loading={save.isPending}
          >
            {tr('تأكيد')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
