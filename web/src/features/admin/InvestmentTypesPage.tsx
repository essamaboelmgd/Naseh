import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { Toggle } from '@/components/ui/Toggle';
import { messageFor, type InvestmentType } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useCreateInvestmentType, useInvestmentTypes, useUpdateInvestmentType } from './hooks';
import {
  KIND_LABELS,
  PAYOUT_LABELS,
  draftOf,
  emptyDraft,
  payoutChoices,
  readDraft,
  type TypeDraft,
  type TypeKind,
} from './investment-type-form';

const KIND_OPTIONS = (Object.keys(KIND_LABELS) as TypeKind[]).map((value) => ({
  value,
  label: KIND_LABELS[value],
}));

export function InvestmentTypesPage() {
  const { t } = useTranslation();
  const types = useInvestmentTypes();
  const [editing, setEditing] = useState<InvestmentType | null>(null);
  if (types.isPending) return <PageSpinner />;
  if (types.isError) return <PageError message={messageFor(types.error)} />;

  return (
    <>
      <PageHeader
        title={t('أنواع الاستثمار')}
        description={t('الأنواع دي بتظهر للمستخدمين لما يضيفوا استثمار. أي تغيير بيتسجل في السجل.')}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <CreateCard />
        <Card className="flex flex-col divide-y divide-line-default">
          {types.data.types.map((type) => (
            <TypeRow
              key={type.id}
              type={type}
              onEdit={() => {
                setEditing(type);
              }}
            />
          ))}
        </Card>
      </div>
      {editing && (
        <EditDialog
          key={editing.id}
          type={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

function TypeRow({ type, onEdit }: { type: InvestmentType; onEdit: () => void }) {
  const { t, locale } = useTranslation();
  const update = useUpdateInvestmentType();
  return (
    <div className="flex flex-wrap items-center gap-3 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body-strong text-ink-900">
          {locale === 'en' ? type.nameEn : type.nameAr}
        </span>
        {locale !== 'en' && (
          <span dir="ltr" className="text-caption text-ink-600">
            {type.nameEn}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>{t(KIND_LABELS[type.kind])}</Badge>
          {type.defaultAnnualRateBp !== null && (
            <Badge tone="brand">
              {t('عائد')} {type.defaultAnnualRateBp / 100}%
            </Badge>
          )}
          {type.payoutOptions.map((option) => (
            <Badge key={option} tone="info">
              {t(PAYOUT_LABELS[option])}
            </Badge>
          ))}
        </div>
        <ErrorNote message={update.error ? messageFor(update.error) : null} />
      </div>
      <Button variant="secondary" size="sm" onClick={onEdit}>
        {t('عدّل')}
      </Button>
      <Toggle
        label={locale === 'en' ? type.nameEn : type.nameAr}
        checked={type.active}
        disabled={update.isPending}
        onChange={(active) => {
          update.mutate({ id: type.id, body: { active } });
        }}
      />
    </div>
  );
}

function PayoutPicker({
  draft,
  onChange,
}: {
  draft: TypeDraft;
  onChange: (next: TypeDraft) => void;
}) {
  const { t } = useTranslation();
  const choices = payoutChoices(draft.kind);
  if (choices.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-caption-medium text-ink-900">{t('طرق صرف العائد')}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {choices.map((option) => (
          <label key={option} className="flex items-center gap-2 text-body text-ink-900">
            <input
              type="checkbox"
              checked={draft.payoutOptions.includes(option)}
              onChange={(event) => {
                onChange({
                  ...draft,
                  payoutOptions: event.target.checked
                    ? [...draft.payoutOptions, option]
                    : draft.payoutOptions.filter((entry) => entry !== option),
                });
              }}
            />
            {t(PAYOUT_LABELS[option])}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function RateField({ draft, onChange }: { draft: TypeDraft; onChange: (next: TypeDraft) => void }) {
  const { t } = useTranslation();
  if (payoutChoices(draft.kind).length === 0) return null;
  return (
    <Input
      label={t('نسبة العائد الافتراضية (%)')}
      type="number"
      inputMode="decimal"
      min={0}
      step="0.01"
      value={draft.rate}
      onChange={(event) => {
        onChange({ ...draft, rate: event.target.value });
      }}
    />
  );
}

function NameFields({
  draft,
  onChange,
}: {
  draft: TypeDraft;
  onChange: (next: TypeDraft) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Input
        label={t('الاسم بالعربي')}
        value={draft.nameAr}
        maxLength={60}
        onChange={(event) => {
          onChange({ ...draft, nameAr: event.target.value });
        }}
      />
      <Input
        label={t('الاسم بالإنجليزي')}
        dir="ltr"
        value={draft.nameEn}
        maxLength={60}
        onChange={(event) => {
          onChange({ ...draft, nameEn: event.target.value });
        }}
      />
    </>
  );
}

function useDraftError() {
  const { t } = useTranslation();
  return (error: 'NAME' | 'RATE') =>
    error === 'NAME'
      ? t('اكتب الاسم بالعربي والإنجليزي.')
      : t('اكتب نسبة بين 0 و100، أو سيبها فاضية.');
}

function CreateCard() {
  const { t } = useTranslation();
  const draftError = useDraftError();
  const create = useCreateInvestmentType();
  const [draft, setDraft] = useState<TypeDraft>(emptyDraft);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = readDraft(draft);
    if (!result.ok) {
      setProblem(draftError(result.error));
      return;
    }
    setProblem(null);
    create.mutate(
      {
        kind: draft.kind,
        nameAr: draft.nameAr.trim(),
        nameEn: draft.nameEn.trim(),
        ...(result.rateBp === null ? {} : { defaultAnnualRateBp: result.rateBp }),
        payoutOptions: result.payoutOptions,
      },
      {
        onSuccess: () => {
          setDraft(emptyDraft);
        },
      },
    );
  };

  return (
    <Card className="self-start p-5">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <CardHeader title={t('نوع جديد')} />
        <Select
          label={t('النوع')}
          value={draft.kind}
          options={KIND_OPTIONS.map((option) => ({ ...option, label: t(option.label) }))}
          onChange={(event) => {
            setDraft({ ...draft, kind: event.target.value as TypeKind, payoutOptions: [] });
          }}
        />
        <NameFields draft={draft} onChange={setDraft} />
        <RateField draft={draft} onChange={setDraft} />
        <PayoutPicker draft={draft} onChange={setDraft} />
        <ErrorNote message={problem ?? (create.error ? messageFor(create.error) : null)} />
        <Button type="submit" loading={create.isPending}>
          {t('ضيف النوع')}
        </Button>
      </form>
    </Card>
  );
}

function EditDialog({ type, onClose }: { type: InvestmentType; onClose: () => void }) {
  const { t } = useTranslation();
  const draftError = useDraftError();
  const update = useUpdateInvestmentType();
  const [draft, setDraft] = useState<TypeDraft>(draftOf(type));
  const [problem, setProblem] = useState<string | null>(null);

  const save = () => {
    const result = readDraft(draft);
    if (!result.ok) {
      setProblem(draftError(result.error));
      return;
    }
    setProblem(null);
    update.mutate(
      {
        id: type.id,
        body: {
          nameAr: draft.nameAr.trim(),
          nameEn: draft.nameEn.trim(),
          defaultAnnualRateBp: result.rateBp,
          payoutOptions: result.payoutOptions,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('تعديل نوع الاستثمار')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('إلغاء')}
          </Button>
          <Button loading={update.isPending} onClick={save}>
            {t('احفظ')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-caption text-ink-600">{t(KIND_LABELS[type.kind])}</p>
        <NameFields draft={draft} onChange={setDraft} />
        <RateField draft={draft} onChange={setDraft} />
        <PayoutPicker draft={draft} onChange={setDraft} />
        <ErrorNote message={problem ?? (update.error ? messageFor(update.error) : null)} />
      </div>
    </Dialog>
  );
}
