import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorNote } from '@/components/ui/Alert';
import { Input, Select } from '@/components/ui/Field';
import { FINANCE, useInstitutions } from '@/features/finance/hooks';
import { messageFor, type Account } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import {
  getPaymentMethods,
  removePaymentMethod,
  savePaymentMethod,
  type PaymentMethod,
} from './account-management-api';

export function PaymentMethodsPanel({ accounts }: { accounts: Account[] }) {
  const { t } = useTranslation();
  const methods = useQuery({ queryKey: [FINANCE, 'payment-methods'], queryFn: getPaymentMethods });
  const client = useQueryClient();
  const [editing, setEditing] = useState<PaymentMethod | 'new' | null>(null);
  const [removing, setRemoving] = useState<PaymentMethod | null>(null);
  const remove = useMutation({
    mutationFn: removePaymentMethod,
    onSuccess: async () => {
      setRemoving(null);
      await client.invalidateQueries({ queryKey: [FINANCE] });
    },
  });
  return (
    <Card className="flex flex-col gap-3 p-5">
      <CardHeader title={t('وسائل الدفع')} />
      <p className="text-caption text-ink-600">
        {t('اربط وسيلة الدفع بحساب بنكي موجود. الرصيد يفضل في الحساب.')}
      </p>
      <ErrorNote message={methods.error ? t(messageFor(methods.error)) : null} />
      {methods.data?.paymentMethods.map((method) => (
        <div
          key={method.id}
          className="flex flex-wrap items-center gap-2 border-t border-line-default py-2"
        >
          <div className="min-w-0 flex-1">
            <p className="text-body-strong">
              <bdi>{method.name}</bdi>
            </p>
            <p className="text-caption text-ink-600">
              <bdi>{accounts.find((a) => a.id === method.accountId)?.name ?? '—'}</bdi>
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditing(method)}>
            {t('تعديل')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              remove.reset();
              setRemoving(method);
            }}
          >
            {t('حذف')}
          </Button>
        </div>
      ))}
      {!accounts.length && (
        <p className="text-caption text-ink-600">{t('ضيف حساب بنكي الأول عشان تربط وسيلة دفع.')}</p>
      )}
      <Button variant="secondary" disabled={!accounts.length} onClick={() => setEditing('new')}>
        {t('ضيف وسيلة دفع')}
      </Button>
      {editing && (
        <MethodDialog
          accounts={accounts}
          method={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {removing && (
        <Dialog
          open
          title={t('حذف وسيلة الدفع')}
          onClose={() => setRemoving(null)}
          footer={
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => remove.mutate(removing.id)}
            >
              {t('حذف')}
            </Button>
          }
        >
          <p>
            <bdi>{removing.name}</bdi>
          </p>
          <ErrorNote message={remove.error ? t(messageFor(remove.error)) : null} />
        </Dialog>
      )}
    </Card>
  );
}

function MethodDialog({
  accounts,
  method,
  onClose,
}: {
  accounts: Account[];
  method?: PaymentMethod | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const institutions = useInstitutions();
  const [name, setName] = useState(method?.name ?? '');
  const [accountId, setAccountId] = useState(method?.accountId ?? '');
  const [institution, setInstitution] = useState(method?.institution ?? '');
  const save = useMutation({
    mutationFn: () =>
      savePaymentMethod(
        {
          name: name.trim(),
          accountId,
          institution: institution
            ? (institutions.data?.institutions.find((item) => item.code === institution)?.code ??
              (method?.institution === institution ? method.institution : null))
            : null,
        },
        method?.id,
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [FINANCE] });
      onClose();
    },
  });
  return (
    <Dialog open title={t(method ? 'تعديل وسيلة الدفع' : 'ضيف وسيلة دفع')} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Input
          label={t('اسم وسيلة الدفع')}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          required
        />
        <Select
          label={t('الحساب البنكي المرتبط')}
          value={accountId}
          onChange={(event) => setAccountId(event.target.value)}
          options={[
            { value: '', label: t('اختار حساب') },
            ...accounts.map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        <Select
          label={t('الجهة (اختياري)')}
          value={institution}
          onChange={(event) => setInstitution(event.target.value)}
          options={[
            { value: '', label: t('اختار') },
            ...(institutions.data?.institutions ?? []).map((i) => ({
              value: i.code,
              label: i.name,
            })),
          ]}
        />
        <ErrorNote message={save.error ? t(messageFor(save.error)) : null} />
        <Button
          type="submit"
          loading={save.isPending}
          disabled={!name.trim() || !accountId || save.isPending}
        >
          {t('احفظ')}
        </Button>
      </form>
    </Dialog>
  );
}
