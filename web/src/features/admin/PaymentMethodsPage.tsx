import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2, Wallet } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Field';
import {
  getAdminPaymentMethods,
  messageFor,
  putAdminPaymentMethods,
  unwrap,
  type SaveBillingMethods,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { FormGrid, SwitchRow } from './parts/form';
import { QueryView } from './parts/QueryView';
import { useAdminMutation } from './parts/queries';

type Method = SaveBillingMethods['methods'][number];
type Draft = Method & { key: string };

const toDraft = (method: Method): Draft => ({ ...method, key: method.id ?? crypto.randomUUID() });

export function PaymentMethodsPage() {
  const { t } = useTranslation();
  const methods = useQuery({
    queryKey: ['admin', 'payment-methods'],
    queryFn: () => unwrap(getAdminPaymentMethods()),
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PageHeader
        title={t('طرق الدفع')}
        description={t('اللي هنا بيظهر للشخص وهو بيشتري، عشان يعرف يحوّل على فين.')}
      />
      <QueryView query={methods}>{(data) => <MethodsForm saved={data.methods} />}</QueryView>
    </>
  );
}

function MethodsForm({ saved }: { saved: Method[] }) {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState(() => saved.map(toDraft));
  const save = useAdminMutation(async (methods: Method[]) => {
    const result = await unwrap(putAdminPaymentMethods({ body: { methods } }));
    setDrafts(result.methods.map(toDraft));
  });
  const edit = (update: (previous: Draft[]) => Draft[]) => {
    save.reset();
    setDrafts(update);
  };
  const change = (key: string, part: Partial<Method>) =>
    edit((previous) =>
      previous.map((draft) => (draft.key === key ? { ...draft, ...part } : draft)),
    );
  const swap = (index: number, other: number) =>
    edit((previous) =>
      previous.map((draft, at) =>
        at === index
          ? (previous[other] ?? draft)
          : at === other
            ? (previous[index] ?? draft)
            : draft,
      ),
    );
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(
      drafts.map(({ id, name, account, instructions, active }) => ({
        ...(id ? { id } : {}),
        name: name.trim(),
        account: account.trim(),
        instructions: instructions?.trim() ?? '',
        active: active ?? true,
      })),
    );
  };
  return (
    <form onSubmit={submit} className="flex max-w-3xl flex-col gap-4">
      {drafts.length === 0 && (
        <Card>
          <EmptyState
            icon={<Wallet aria-hidden />}
            title={t('مفيش طرق دفع')}
            body={t('الناس مش هتقدر تشتري اشتراك لحد ما تضيف طريقة واحدة على الأقل.')}
          />
        </Card>
      )}
      {drafts.map((draft, index) => (
        <Card key={draft.key} className="flex flex-col gap-4 p-5">
          <FormGrid>
            <Input
              label={t('الاسم')}
              placeholder={t('فودافون كاش')}
              required
              maxLength={60}
              value={draft.name}
              onChange={(event) => change(draft.key, { name: event.target.value })}
            />
            <Input
              label={t('الرقم أو العنوان اللي بيتحوّل عليه')}
              dir="ltr"
              required
              maxLength={120}
              value={draft.account}
              onChange={(event) => change(draft.key, { account: event.target.value })}
            />
          </FormGrid>
          <Input
            label={t('تعليمات للشخص (اختياري)')}
            maxLength={500}
            value={draft.instructions ?? ''}
            onChange={(event) => change(draft.key, { instructions: event.target.value })}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-default pt-3">
            <SwitchRow
              label={t('ظاهرة للناس')}
              checked={draft.active ?? true}
              onChange={(active) => change(draft.key, { active })}
            />
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="icon"
                aria-label={`${t('طلّع لفوق')} ${draft.name}`}
                disabled={index === 0}
                onClick={() => swap(index, index - 1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label={`${t('نزّل لتحت')} ${draft.name}`}
                disabled={index === drafts.length - 1}
                onClick={() => swap(index, index + 1)}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                variant="danger"
                size="icon"
                aria-label={`${t('شيل')} ${draft.name}`}
                onClick={() =>
                  edit((previous) => previous.filter((item) => item.key !== draft.key))
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          </div>
        </Card>
      ))}
      <ErrorNote message={save.error ? messageFor(save.error) : null} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={save.isPending} disabled={save.isPending}>
          {t('احفظ طرق الدفع')}
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            edit((previous) => [
              ...previous,
              toDraft({ name: '', account: '', instructions: '', active: true }),
            ])
          }
        >
          <Plus aria-hidden />
          {t('طريقة جديدة')}
        </Button>
        {save.isSuccess && (
          <p role="status" className="text-body-strong text-brand-600">
            {t('اتحفظت')}
          </p>
        )}
      </div>
    </form>
  );
}
