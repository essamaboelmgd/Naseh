import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { DayField } from '@/components/ui/DayField';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import {
  messageFor,
  patchAdminLedgerById,
  postAdminLedger,
  unwrap,
  type CreateLedgerEntry,
  type LedgerEntry,
} from '@/lib/api/client';
import { cairoDateKey } from '@/lib/date-key';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { LEDGER_KIND, LEDGER_KINDS, type LedgerKind } from './ledger-kinds';
import { FormGrid } from './parts/form';
import { piastresOf, poundsText, wholeNumber } from './parts/form-values';
import { useAdminMutation } from './parts/queries';

const MAX_COUNT = 1_000_000_000;

/** Undefined marks something typed that is not a count; empty is a real "not known". */
const optionalCount = (text: string): number | null | undefined =>
  text.trim() === '' ? null : (wholeNumber(text, 0, MAX_COUNT) ?? undefined);

export function LedgerForm({
  entry,
  kinds = LEDGER_KINDS,
  onClose,
}: {
  entry: LedgerEntry | null;
  kinds?: readonly LedgerKind[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [today] = useState(() => cairoDateKey(new Date().toISOString()));
  const [kind, setKind] = useState<LedgerKind>(entry?.kind ?? kinds[0] ?? 'EXPENSE');
  const [day, setDay] = useState(entry?.day ?? today);
  const [text, setText] = useState({
    amount: entry ? poundsText(entry.amount) : '',
    category: entry?.category ?? '',
    partner: entry?.partner ?? '',
    utmSource: entry?.utmSource ?? '',
    utmCampaign: entry?.utmCampaign ?? '',
    impressions: entry?.impressions?.toString() ?? '',
    clicks: entry?.clicks?.toString() ?? '',
    note: entry?.note ?? '',
  });
  const field = (key: keyof typeof text) => ({
    value: text[key],
    onChange: (event: { target: { value: string } }) =>
      setText((previous) => ({ ...previous, [key]: event.target.value })),
  });
  const save = useAdminMutation(
    (body: CreateLedgerEntry) =>
      entry
        ? unwrap(patchAdminLedgerById({ path: { id: entry.id }, body }))
        : unwrap(postAdminLedger({ body })),
    onClose,
  );
  const ad = kind === 'AD_SPEND';
  const amount = piastresOf(text.amount);
  const impressions = optionalCount(text.impressions);
  const clicks = optionalCount(text.clicks);
  const countError = t('لازم رقم صحيح من غير كسور.');
  const ready =
    amount !== null &&
    amount > 0 &&
    day !== '' &&
    (!ad || (impressions !== undefined && clicks !== undefined && text.utmSource.trim() !== ''));

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || save.isPending) return;
    save.mutate({
      kind,
      amount,
      day,
      category: kind === 'EXPENSE' ? text.category.trim() || null : null,
      partner: kind === 'DISTRIBUTION' ? text.partner.trim() || null : null,
      utmSource: ad ? text.utmSource.trim() : null,
      utmCampaign: ad ? text.utmCampaign.trim() || null : null,
      impressions: ad ? (impressions ?? null) : null,
      clicks: ad ? (clicks ?? null) : null,
      note: text.note.trim() || null,
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={entry ? t('عدّل الحركة') : t(kinds.length === 1 ? LEDGER_KIND[kind].add : 'سجّل حركة')}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        {kinds.length > 1 && (
          <Select
            label={t('النوع')}
            value={kind}
            onChange={(event) => setKind(event.target.value as LedgerKind)}
            options={kinds.map((value) => ({ value, label: t(LEDGER_KIND[value].label) }))}
          />
        )}
        <FormGrid>
          <Input
            label={t('المبلغ')}
            inputMode="decimal"
            addon={t('ج.م')}
            required
            {...field('amount')}
          />
          <DayField label={t('اليوم')} value={day} max={today} onChange={setDay} />
        </FormGrid>
        {kind === 'EXPENSE' && (
          <Input
            label={t('اتصرف على إيه')}
            maxLength={60}
            placeholder={t('سيرفر، تصميم، مرتبات')}
            {...field('category')}
          />
        )}
        {kind === 'DISTRIBUTION' && (
          <Input label={t('اتحوّل لمين')} maxLength={60} {...field('partner')} />
        )}
        {ad && (
          <>
            <FormGrid>
              <Input
                label={t('المصدر (utm_source)')}
                dir="ltr"
                maxLength={100}
                placeholder="facebook"
                hint={t('نفس الكلمة اللي في رابط الإعلان، عشان نربط الصرف بالتسجيلات.')}
                required
                {...field('utmSource')}
              />
              <Input
                label={t('الحملة (utm_campaign)')}
                dir="ltr"
                maxLength={100}
                {...field('utmCampaign')}
              />
            </FormGrid>
            <FormGrid>
              <Input
                label={t('مرات الظهور (اختياري)')}
                inputMode="numeric"
                error={impressions === undefined ? countError : undefined}
                {...field('impressions')}
              />
              <Input
                label={t('الضغطات (اختياري)')}
                inputMode="numeric"
                error={clicks === undefined ? countError : undefined}
                {...field('clicks')}
              />
            </FormGrid>
          </>
        )}
        <Input label={t('ملاحظة (اختياري)')} maxLength={300} {...field('note')} />
        <ErrorNote message={save.error ? messageFor(save.error) : null} />
        <Button type="submit" loading={save.isPending} disabled={!ready || save.isPending}>
          {t('احفظ')}
        </Button>
      </form>
    </Dialog>
  );
}
