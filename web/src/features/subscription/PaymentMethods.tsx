import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { BillingMethod } from './hooks';
import { Button } from '@/components/ui/Button';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChoiceCard } from './ChoiceCard';

type CopyState = 'idle' | 'copied' | 'failed';

function AccountToPay({ method }: { method: BillingMethod }) {
  const { t: tr } = useTranslation();
  const [state, setState] = useState<CopyState>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(method.account);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="flex flex-col gap-3 rounded-field bg-bg-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p dir="ltr" className="text-h3 break-all">
          {method.account}
        </p>
        <Button variant="secondary" onClick={() => void copy()}>
          {state === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
          {tr(state === 'copied' ? 'اتنسخ' : 'انسخ بيانات الدفع')}
        </Button>
      </div>
      {method.instructions && (
        <p className="text-body whitespace-pre-wrap text-ink-600">{method.instructions}</p>
      )}
      {state === 'failed' && (
        <p role="status" className="text-caption text-danger-600">
          {tr('النسخ مشتغلش. انسخ بيانات الدفع يدوي.')}
        </p>
      )}
    </div>
  );
}

export function PaymentMethods({
  methods,
  selectedId,
  onSelect,
}: {
  methods: BillingMethod[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const { t: tr } = useTranslation();
  if (methods.length === 0)
    return (
      <p role="status" className="rounded-field bg-bg-soft p-4 text-body">
        {tr('الاشتراك بيفتح قريب. مفيش طرق دفع متاحة دلوقتي.')}
      </p>
    );
  const selected = methods.find((method) => method.id === selectedId);
  return (
    <>
      <div role="radiogroup" aria-label={tr('طريقة الدفع')} className="flex flex-col gap-2">
        {methods.map((method) => (
          <ChoiceCard
            key={method.id}
            name="method"
            checked={method.id === selectedId}
            onSelect={() => onSelect(method.id)}
          >
            <span className="text-body-strong">{method.name}</span>
          </ChoiceCard>
        ))}
      </div>
      {selected && <AccountToPay key={selected.id} method={selected} />}
    </>
  );
}
