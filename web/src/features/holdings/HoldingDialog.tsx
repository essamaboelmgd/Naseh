import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Dialog } from '@/components/ui/Dialog';
import { MutationError } from '@/features/finance/MutationError';
import type { Holding } from '@/lib/api/client';
import { HoldingFields } from './HoldingFields';
import { TradeAccountField } from './TradeAccountField';
import {
  initialHoldingState,
  toCreateBody,
  toUpdateBody,
  validateHolding,
  type HoldingFormErrors,
  type HoldingFormState,
} from './holding-form';
import { KIND_ICON, KIND_LABEL, type HoldingKind } from './holding-labels';
import { useCreateHolding, useUpdateHolding } from './hooks';
import { SoonTag } from './SoonTag';
import { useStocksOpen } from './stocks-open';

const KINDS: HoldingKind[] = ['GOLD', 'STOCK', 'CRYPTO', 'CERTIFICATE', 'REAL_ESTATE', 'OTHER'];

interface Props {
  holding?: Holding;
  /** Opens the add dialog on this kind, for the gold and investment pages. */
  initialKind?: HoldingKind;
  onClose: () => void;
}

/** Adds an asset of any kind, or corrects an existing one. */
export function HoldingDialog({ holding, initialKind, onClose }: Props) {
  const { t: tr } = useTranslation();
  const create = useCreateHolding();
  const update = useUpdateHolding();
  const stocksOpen = useStocksOpen();
  const mutation = holding ? update : create;
  const [state, setState] = useState<HoldingFormState>(() =>
    initialHoldingState(initialKind, holding),
  );
  const [errors, setErrors] = useState<HoldingFormErrors>({});
  const [accountId, setAccountId] = useState('');

  const set = <K extends keyof HoldingFormState>(key: K, value: HoldingFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const pickKind = (kind: HoldingKind) => {
    setState(initialHoldingState(kind));
    setErrors({});
    setAccountId('');
    create.reset();
  };

  const submit = () => {
    const found = validateHolding(state, Boolean(holding));
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const done = { onSuccess: onClose };
    if (holding) update.mutate({ id: holding.id, body: toUpdateBody(state) }, done);
    else {
      const body = toCreateBody(state);
      create.mutate(
        accountId && (body.kind === 'GOLD' || body.kind === 'STOCK' || body.kind === 'CRYPTO')
          ? { ...body, accountId }
          : body,
        done,
      );
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={holding ? tr('تعديل الأصل') : tr('ضيف أصل')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {holding ? tr('احفظ') : tr('ضيف الأصل')}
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
        {!holding && (
          <div role="group" aria-label={tr('نوع الأصل')} className="flex flex-wrap gap-2">
            {KINDS.map((kind) => {
              const Icon = KIND_ICON[kind];
              const soon = kind === 'STOCK' && !stocksOpen;
              return (
                <Chip
                  key={kind}
                  selected={state.kind === kind}
                  aria-pressed={state.kind === kind}
                  disabled={soon}
                  icon={<Icon className="size-4" aria-hidden />}
                  onClick={() => {
                    pickKind(kind);
                  }}
                >
                  {tr(KIND_LABEL[kind])}
                  {soon && <SoonTag />}
                </Chip>
              );
            })}
          </div>
        )}
        <HoldingFields state={state} errors={errors} set={set} editing={Boolean(holding)} />
        {!holding &&
          (state.kind === 'GOLD' || state.kind === 'STOCK' || state.kind === 'CRYPTO') && (
            <TradeAccountField value={accountId} onChange={setAccountId} />
          )}
        <MutationError error={mutation.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
