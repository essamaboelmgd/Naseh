import { useTranslation } from '@/lib/i18n/useTranslation';
import { DayField } from '@/components/ui/DayField';
import { Input, Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import type { HoldingFormErrors, HoldingFormState } from './holding-form';
import { usePrices } from './hooks';

type Set = <K extends keyof HoldingFormState>(key: K, value: HoldingFormState[K]) => void;

interface FieldsProps {
  state: HoldingFormState;
  errors: HoldingFormErrors;
  set: Set;
  editing: boolean;
}

const PAYOUTS = [
  { value: 'MONTHLY', label: 'كل شهر' },
  { value: 'QUARTERLY', label: 'كل 3 شهور' },
  { value: 'SEMI_ANNUAL', label: 'كل 6 شهور' },
  { value: 'ANNUAL', label: 'كل سنة' },
  { value: 'AT_MATURITY', label: 'في الآخر' },
];

const KARATS = [
  { value: '24', label: 'عيار 24' },
  { value: '21', label: 'عيار 21' },
  { value: '18', label: 'عيار 18' },
];

const COST_MODES = [
  { value: 'TOTAL', label: 'إجمالي اللي دفعته' },
  { value: 'AVERAGE', label: 'سعر الوحدة' },
] as const;

const GOLD_FORMS = [
  { value: 'GRAMS', label: 'جرامات' },
  { value: 'POUND', label: 'جنيه دهب' },
] as const;

function CostFields({ state, errors, set, editing }: FieldsProps) {
  const { t: tr } = useTranslation();
  return (
    <>
      {!editing && (
        <Segmented
          block
          label={tr('طريقة كتابة السعر')}
          value={state.costMode}
          options={COST_MODES.map((option) => ({ ...option, label: tr(option.label) }))}
          onChange={(value) => {
            set('costMode', value);
          }}
        />
      )}
      <Input
        label={state.costMode === 'AVERAGE' ? 'سعر الوحدة اللي اشتريت بيه' : tr('اللي دفعته')}
        inputMode="decimal"
        placeholder="0"
        addon={tr('ج.م')}
        value={state.cost}
        error={errors.cost}
        onChange={(event) => {
          set('cost', event.target.value);
        }}
      />
    </>
  );
}

function SymbolField({ state, errors, set, editing }: FieldsProps) {
  const { t: tr } = useTranslation();
  const kind = state.kind === 'CRYPTO' ? 'CRYPTO' : 'STOCK';
  const prices = usePrices(kind);
  const listId = `symbols-${kind}`;
  return (
    <>
      <Input
        label={tr(kind === 'STOCK' ? 'رمز السهم' : 'رمز العملة')}
        placeholder={kind === 'STOCK' ? 'COMI' : 'BTC'}
        dir="ltr"
        list={listId}
        disabled={editing}
        value={state.symbol}
        error={errors.symbol}
        onChange={(event) => {
          set('symbol', event.target.value.toUpperCase());
        }}
      />
      <datalist id={listId}>
        {(prices.data?.prices ?? []).map((price) => (
          <option key={price.symbol} value={price.symbol}>
            {price.name ?? price.symbol}
          </option>
        ))}
      </datalist>
    </>
  );
}

function QuantityFields(props: FieldsProps) {
  const { t: tr } = useTranslation();
  const { state, errors, set, editing } = props;
  const gold = state.kind === 'GOLD';
  const unit = gold ? (state.goldForm === 'POUND' ? tr('جنيه') : tr('جرام')) : undefined;
  return (
    <>
      {gold && !editing && (
        <Segmented
          block
          label={tr('الدهب بالجرامات ولا بالجنيه')}
          value={state.goldForm}
          options={GOLD_FORMS.map((option) => ({ ...option, label: tr(option.label) }))}
          onChange={(value) => {
            set('goldForm', value);
          }}
        />
      )}
      {gold && state.goldForm === 'GRAMS' && !editing && (
        <Select
          label={tr('العيار')}
          options={KARATS.map((option) => ({ ...option, label: tr(option.label) }))}
          value={state.karat}
          onChange={(event) => {
            set('karat', event.target.value as HoldingFormState['karat']);
          }}
        />
      )}
      {!gold && <SymbolField {...props} />}
      <Input
        label={gold ? tr('الكمية') : state.kind === 'STOCK' ? tr('عدد الأسهم') : tr('الكمية')}
        inputMode="decimal"
        placeholder="0"
        {...(unit ? { addon: unit } : {})}
        value={state.quantity}
        error={errors.quantity}
        onChange={(event) => {
          set('quantity', event.target.value);
        }}
      />
      <CostFields {...props} />
      {!editing && (
        <DayField
          label={tr('اشتريته امتى؟')}
          value={state.day}
          onChange={(value) => {
            set('day', value);
          }}
        />
      )}
    </>
  );
}

function CertificateFields({ state, errors, set }: FieldsProps) {
  const { t: tr } = useTranslation();
  return (
    <>
      <Input
        label={tr('اسم الشهادة')}
        placeholder={tr('مثلاً: شهادة الأهلي 27%')}
        value={state.name}
        error={errors.name}
        onChange={(event) => {
          set('name', event.target.value);
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          label={tr('المبلغ')}
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
          value={state.principal}
          error={errors.principal}
          onChange={(event) => {
            set('principal', event.target.value);
          }}
        />
        <Input
          label={tr('العائد السنوي')}
          inputMode="decimal"
          placeholder="27"
          addon="%"
          value={state.ratePercent}
          error={errors.ratePercent}
          onChange={(event) => {
            set('ratePercent', event.target.value);
          }}
        />
      </div>
      <Select
        label={tr('بيصرف العائد')}
        options={PAYOUTS.map((option) => ({ ...option, label: tr(option.label) }))}
        value={state.payout}
        onChange={(event) => {
          set('payout', event.target.value as HoldingFormState['payout']);
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <DayField
          label={tr('تاريخ البداية')}
          value={state.startDate}
          error={errors.startDate}
          onChange={(value) => {
            set('startDate', value);
          }}
        />
        <DayField
          label={tr('تاريخ الاستحقاق')}
          value={state.endDate}
          error={errors.endDate}
          onChange={(value) => {
            set('endDate', value);
          }}
        />
      </div>
    </>
  );
}

function ManualFields({ state, errors, set, editing }: FieldsProps) {
  const { t: tr } = useTranslation();
  return (
    <>
      <Input
        label={tr('الاسم')}
        placeholder={tr(state.kind === 'REAL_ESTATE' ? 'مثلاً: شقة التجمع' : 'مثلاً: عربية')}
        value={state.name}
        error={errors.name}
        onChange={(event) => {
          set('name', event.target.value);
        }}
      />
      <Input
        label={tr('قيمته دلوقتي')}
        inputMode="decimal"
        placeholder="0"
        addon={tr('ج.م')}
        value={state.manualValue}
        error={errors.manualValue}
        onChange={(event) => {
          set('manualValue', event.target.value);
        }}
      />
      {!editing && (
        <Input
          label={tr('اشتريته بكام؟ (اختياري)')}
          inputMode="decimal"
          placeholder="0"
          addon={tr('ج.م')}
          value={state.cost}
          error={errors.cost}
          onChange={(event) => {
            set('cost', event.target.value);
          }}
        />
      )}
    </>
  );
}

/** The fields of the add and edit dialog; which ones show depends on the kind of asset. */
export function HoldingFields(props: FieldsProps) {
  const { t: tr } = useTranslation();
  const { state, set } = props;
  const quantityBased = state.kind === 'GOLD' || state.kind === 'STOCK' || state.kind === 'CRYPTO';
  return (
    <>
      {quantityBased && <QuantityFields {...props} />}
      {state.kind === 'CERTIFICATE' && <CertificateFields {...props} />}
      {(state.kind === 'REAL_ESTATE' || state.kind === 'OTHER') && <ManualFields {...props} />}
      {quantityBased && (
        <Input
          label={tr(state.kind === 'GOLD' ? 'اسم (اختياري)' : 'اسم الشركة أو العملة (اختياري)')}
          maxLength={60}
          value={state.name}
          onChange={(event) => {
            set('name', event.target.value);
          }}
        />
      )}
      <Input
        label={tr('ملاحظة (اختياري)')}
        maxLength={120}
        value={state.note}
        onChange={(event) => {
          set('note', event.target.value);
        }}
      />
    </>
  );
}
