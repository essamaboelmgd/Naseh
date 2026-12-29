import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { DayField } from '@/components/ui/DayField';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { useAccounts, useCategories } from '@/features/finance/hooks';
import { MutationError } from '@/features/finance/MutationError';
import { todayKey } from '@/lib/date-key';
import { useCreateSplit } from '@/features/debts/hooks';
import { ItemsEditor } from './ItemsEditor';
import { ParticipantsEditor } from './ParticipantsEditor';
import { SharePreview } from './SharePreview';
import { useSplitPreview } from './use-split-preview';
import {
  addParticipant,
  hasErrors,
  initialSplitState,
  removeParticipant,
  toCreateSplitBody,
  toPreviewBody,
  validateSplit,
  type SplitFormErrors,
  type SplitFormState,
  type SplitMethod,
} from './split-form';

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: 'EQUAL', label: 'بالتساوي' },
  { value: 'ITEMS', label: 'بالأصناف' },
];

export function SplitBuilderPage() {
  const { t: tr } = useTranslation();
  const navigate = useNavigate();
  const accounts = useAccounts();
  const categories = useCategories();
  const create = useCreateSplit();
  const prefill = useLocation().state as Partial<SplitFormState> | null;
  const [state, setState] = useState<SplitFormState>(() => ({
    ...initialSplitState(),
    ...prefill,
  }));
  const [errors, setErrors] = useState<SplitFormErrors>({});

  const set = <K extends keyof SplitFormState>(key: K, value: SplitFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validateSplit(state);
    setErrors(found);
    if (hasErrors(found)) return;
    create.mutate(toCreateSplitBody(state), {
      onSuccess: (split) => {
        void navigate(`/splits/${split.id}`);
      },
    });
  };

  const { preview, pending } = useSplitPreview(toPreviewBody(state));
  const expenseCategories = (categories.data?.categories ?? []).filter(
    (category) => category.kind === 'EXPENSE' && !category.archived,
  );
  const mainAccounts = (accounts.data?.accounts ?? []).filter(
    (account) => account.currency === 'EGP',
  );

  return (
    <>
      <Link
        to="/splits"
        className="mb-6 inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
        {tr('تقسيم الفواتير')}
      </Link>
      <PageHeader
        title={tr('تقسيم فاتورة جديد')}
        description={tr('اكتب الحساب ووزّعه على اللي كان معاك.')}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="flex flex-col gap-6 p-6">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <Input
              label={tr('اسم الحساب')}
              placeholder={tr('مثلاً: عشا الجمعة')}
              value={state.title}
              error={errors.title}
              maxLength={60}
              onChange={(event) => {
                set('title', event.target.value);
              }}
            />
            <DayField
              label={tr('التاريخ')}
              value={state.date}
              error={errors.date}
              max={todayKey()}
              onChange={(value) => {
                set('date', value);
              }}
            />
          </div>

          <Segmented
            label={tr('طريقة التقسيم')}
            value={state.method}
            onChange={(method) => {
              set('method', method);
            }}
            options={METHODS.map((item) => ({ ...item, label: tr(item.label) }))}
          />

          <ParticipantsEditor
            participants={state.participants}
            error={errors.participants}
            onAdd={(name, personId) => {
              setState((current) => {
                const next = addParticipant(current, name, personId);
                const added = next.participants.at(-1);
                if (next === current || !added) return next;
                return {
                  ...next,
                  items: next.items.map((item) => ({
                    ...item,
                    assignees:
                      item.assignees.length === current.participants.length
                        ? [...item.assignees, added.key]
                        : item.assignees,
                  })),
                };
              });
              setErrors((current) => ({ ...current, participants: undefined }));
            }}
            onRemove={(key) => {
              setState((current) => removeParticipant(current, key));
            }}
          />

          {state.method === 'EQUAL' ? (
            <Input
              label={tr('مبلغ الحساب')}
              inputMode="decimal"
              placeholder="0"
              addon={tr('ج.م')}
              value={state.amount}
              error={errors.amount}
              onChange={(event) => {
                set('amount', event.target.value);
              }}
            />
          ) : (
            <ItemsEditor
              items={state.items}
              participants={state.participants}
              error={errors.items}
              onChange={(items) => {
                set('items', items);
              }}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr('الضريبة')}
              inputMode="decimal"
              placeholder="0"
              addon="%"
              value={state.taxPercent}
              error={errors.taxPercent}
              onChange={(event) => {
                set('taxPercent', event.target.value);
              }}
            />
            <Input
              label={tr('الخدمة')}
              inputMode="decimal"
              placeholder="0"
              addon="%"
              value={state.servicePercent}
              error={errors.servicePercent}
              onChange={(event) => {
                set('servicePercent', event.target.value);
              }}
            />
          </div>

          <div className="flex flex-col gap-4 border-t border-line-default pt-5">
            <label className="flex items-center gap-3 text-body">
              <input
                type="checkbox"
                className="size-5 accent-brand-500"
                checked={state.paidByMe}
                onChange={(event) => {
                  set('paidByMe', event.target.checked);
                }}
              />
              {tr('أنا اللي دفعت الحساب')}
            </label>
            {state.paidByMe && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label={tr('دفعت من حساب')}
                  hint={tr('نصيبك بس هيتسجل مصروف.')}
                  value={state.accountId}
                  options={[
                    { value: '', label: tr('من غير حساب') },
                    ...mainAccounts.map((account) => ({ value: account.id, label: account.name })),
                  ]}
                  onChange={(event) => {
                    set('accountId', event.target.value);
                  }}
                />
                <Select
                  label={tr('فئة نصيبك')}
                  value={state.categoryId}
                  options={[
                    { value: '', label: tr('من غير فئة') },
                    ...expenseCategories.map((entry) => ({
                      value: entry.id,
                      label: categoryName(entry),
                    })),
                  ]}
                  onChange={(event) => {
                    set('categoryId', event.target.value);
                  }}
                />
              </div>
            )}
            <label className="flex items-center gap-3 text-body">
              <input
                type="checkbox"
                className="size-5 accent-brand-500"
                checked={state.createPeople}
                onChange={(event) => {
                  set('createPeople', event.target.checked);
                }}
              />
              {tr('اعمل أشخاص جداد للأسماء')}
            </label>
          </div>

          <MutationError error={create.error} />
          <Button size="lg" loading={create.isPending} onClick={submit}>
            {tr('اعمل التقسيم')}
          </Button>
        </Card>

        <div className="lg:sticky lg:top-6">
          <SharePreview preview={preview} participants={state.participants} pending={pending} />
        </div>
      </div>
    </>
  );
}
