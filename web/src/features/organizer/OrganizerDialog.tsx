import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Input, Select } from '@/components/ui/Field';
import { MutationError } from '@/features/finance/MutationError';
import { CURRENCIES } from '@/features/settings/options';
import { useOrganizerActions, type OrganizerItem } from './organizer-api';
import {
  changedFields,
  formBody,
  initialForm,
  validateForm,
  type OrganizerErrors,
  type OrganizerForm,
} from './organizer-form';

export function OrganizerDialog({ item, onClose }: { item?: OrganizerItem; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const { create, update, remove } = useOrganizerActions();
  const [form, setForm] = useState(() => initialForm(item));
  const [errors, setErrors] = useState<OrganizerErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const formId = useId();
  const busy = create.isPending || update.isPending || remove.isPending;
  const set = <K extends keyof OrganizerForm>(key: K, value: OrganizerForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const submit = () => {
    const found = validateForm(form);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    const body = formBody(form, item);
    if (item) {
      const changes = changedFields(body, item);
      if (!Object.keys(changes).length) onClose();
      else update.mutate({ id: item.id, body: changes }, { onSuccess: onClose });
    } else create.mutate(body, { onSuccess: onClose });
  };
  const currencies = CURRENCIES.some((entry) => entry.value === form.currency)
    ? CURRENCIES
    : [...CURRENCIES, { value: form.currency, label: form.currency }];

  return (
    <Dialog
      open
      onClose={onClose}
      title={item ? tr('تعديل المهمة أو الميعاد') : tr('مهمة جديدة')}
      footer={
        <>
          {item && !confirmDelete && (
            <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
              {tr('احذف')}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={confirmDelete ? () => setConfirmDelete(false) : onClose}
          >
            {tr('إلغاء')}
          </Button>
          {confirmDelete && item ? (
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => remove.mutate(item.id, { onSuccess: onClose })}
            >
              {tr('أكد الحذف')}
            </Button>
          ) : (
            <Button type="submit" form={formId} loading={busy}>
              {item ? tr('احفظ') : tr('ضيف')}
            </Button>
          )}
        </>
      }
    >
      {confirmDelete ? (
        <div className="flex flex-col gap-4">
          <p>{say(`متأكد إنك عايز تحذف «${item?.title}»؟`, `Delete “${item?.title}”?`)}</p>
          <MutationError error={remove.error} />
        </div>
      ) : (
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
            label={tr('الاسم')}
            value={form.title}
            maxLength={80}
            error={errors.title}
            onChange={(event) => set('title', event.target.value)}
          />
          <Select
            label={tr('النوع')}
            value={form.kind}
            options={[
              { value: 'TASK', label: tr('مهمة') },
              { value: 'APPOINTMENT', label: tr('ميعاد') },
            ]}
            onChange={(event) => set('kind', event.target.value as OrganizerForm['kind'])}
          />
          <Input
            label={tr(
              form.kind === 'APPOINTMENT' ? 'تاريخ ووقت الميعاد' : 'تاريخ ووقت المهمة (اختياري)',
            )}
            type="datetime-local"
            dir="ltr"
            value={form.dueAt}
            error={errors.dueAt}
            onChange={(event) => set('dueAt', event.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr('المبلغ المتوقع (اختياري)')}
              inputMode="decimal"
              value={form.amount}
              error={errors.amount}
              onChange={(event) => set('amount', event.target.value)}
            />
            <Select
              label={tr('العملة')}
              value={form.currency}
              options={currencies}
              disabled={!form.amount.trim()}
              error={errors.currency}
              onChange={(event) => set('currency', event.target.value)}
            />
          </div>
          <Checkbox
            label={tr('مهم')}
            checked={form.priority === 'IMPORTANT'}
            onChange={(event) => set('priority', event.target.checked ? 'IMPORTANT' : 'NORMAL')}
          />
          {item?.reserved && (
            <p className="text-caption text-ink-600">
              {tr('تغيير النوع أو الميعاد أو المبلغ أو العملة هيفك الحجز.')}
            </p>
          )}
          {item?.remindAt && (
            <p className="text-caption text-ink-600">{tr('تغيير الميعاد هيلغي التذكير الحالي.')}</p>
          )}
          <MutationError error={item ? update.error : create.error} />
        </form>
      )}
    </Dialog>
  );
}
