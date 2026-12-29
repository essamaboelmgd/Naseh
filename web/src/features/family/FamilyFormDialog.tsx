import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useId, useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { CURRENCIES } from '@/features/settings/options';
import { messageFor, type Family } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { useFamilyAction } from './family-api';

export function FamilyFormDialog({
  mode,
  family,
  onClose,
}: {
  mode: 'create' | 'join' | 'edit';
  family?: Family;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const action = useFamilyAction();
  const formId = useId();
  const [name, setName] = useState(family?.name ?? '');
  const [budget, setBudget] = useState(family ? toPoundsText(family.budget) : '');
  const [currency, setCurrency] = useState(family?.currency ?? 'EGP');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<{ name?: string; budget?: string; code?: string }>({});
  const currencies = CURRENCIES.some((entry) => entry.value === currency)
    ? CURRENCIES
    : [...CURRENCIES, { value: currency, label: currency }];

  const submit = () => {
    const found: typeof errors = {};
    const amount = parsePounds(budget);
    if (mode === 'join') {
      if (!/^[a-f0-9]{64}$/.test(code.trim().toLowerCase()))
        found.code = say('اكتب كود الدعوة كامل.', 'Enter the full invite code.');
    } else {
      if (name.trim().length < 2 || name.trim().length > 60)
        found.name = say('اكتب اسم من 2 إلى 60 حرف.', 'Enter a name with 2 to 60 characters.');
      if (amount === null || amount > 1_000_000_000_000)
        found.budget = say(
          'اكتب ميزانية موجبة لحد 10 مليار.',
          'Enter a positive budget up to 10 billion.',
        );
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    if (mode === 'join')
      action.mutate({ type: 'join', code: code.trim().toLowerCase() }, { onSuccess: onClose });
    else if (amount !== null) {
      const body = { name: name.trim(), budget: amount };
      action.mutate(
        mode === 'edit' ? { type: 'edit', body } : { type: 'create', body: { ...body, currency } },
        { onSuccess: onClose },
      );
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        mode === 'create'
          ? tr('اعمل عيلة جديدة')
          : mode === 'join'
            ? tr('انضم لعيلة')
            : tr('تعديل ميزانية العيلة')
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button type="submit" form={formId} loading={action.isPending}>
            {mode === 'join' ? tr('انضم') : mode === 'edit' ? tr('احفظ') : tr('اعمل العيلة')}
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
        {mode === 'join' ? (
          <Input
            label={tr('كود الدعوة')}
            dir="ltr"
            value={code}
            error={errors.code}
            onChange={(event) => setCode(event.target.value)}
          />
        ) : (
          <>
            <Input
              label={tr('اسم العيلة')}
              value={name}
              maxLength={60}
              error={errors.name}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              label={tr('ميزانية البيت')}
              inputMode="decimal"
              value={budget}
              error={errors.budget}
              onChange={(event) => setBudget(event.target.value)}
            />
            {mode === 'create' && (
              <Select
                label={tr('العملة')}
                value={currency}
                options={currencies}
                onChange={(event) => setCurrency(event.target.value)}
              />
            )}
          </>
        )}
        {mode !== 'edit' && (
          <p className="text-caption text-ink-600">
            {tr('مشاركة مصاريفك مقفولة تلقائيًا. تقدر تفعّلها من الصلاحيات لما تحب.')}
          </p>
        )}
        {action.error && <ErrorNote message={messageFor(action.error)} />}
      </form>
    </Dialog>
  );
}
