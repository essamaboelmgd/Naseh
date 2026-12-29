import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { controlClass } from '@/components/ui/field-style';
import { CURRENCIES } from '@/features/settings/options';
import {
  messageFor,
  type Account,
  type CaptureInput,
  type SmsPreviewInput,
  type SmsPreviewResult,
} from '@/lib/api/client';
import { formatPiastres, parsePounds, toLocalInput, toPoundsText } from '@/lib/format';
import { SmsPreviewForm } from './SmsPreviewForm';
import { sourceLabel } from './source-label';

export type ManualSource = 'SMS' | 'RECEIPT' | 'VOICE';

export function ManualCapture({
  source,
  accounts,
  busy,
  onClose,
  onStage,
  onPreviewSms,
}: {
  source: ManualSource;
  accounts: Account[];
  busy: boolean;
  onClose: () => void;
  onStage: (item: CaptureInput) => Promise<void>;
  onPreviewSms?: (body: SmsPreviewInput) => Promise<SmsPreviewResult>;
}) {
  const { t: tr } = useTranslation();
  const [type, setType] = useState<CaptureInput['type']>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [sender, setSender] = useState('');
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState('EGP');
  const [date, setDate] = useState(() => toLocalInput(new Date().toISOString()));
  const [draft, setDraft] = useState<CaptureInput | null>(null);
  const [error, setError] = useState('');
  const [pasting, setPasting] = useState(false);
  const [externalId, setExternalId] = useState<string | undefined>();
  const [originalTime, setOriginalTime] = useState<{ input: string; iso: string } | null>(null);
  const account = accounts.find((entry) => entry.id === accountId && !entry.archived);
  const unit = account?.currency ?? currency;

  function review() {
    const piastres = parsePounds(amount);
    const time = new Date(date);
    if (
      !piastres ||
      !Number.isSafeInteger(piastres) ||
      !date ||
      Number.isNaN(time.getTime()) ||
      (source === 'SMS' && !sender.trim())
    ) {
      setError(tr('راجع المبلغ والتاريخ واسم البنك لو دي رسالة.'));
      return;
    }
    setError('');
    setDraft({
      source,
      type,
      amount: piastres,
      currency: unit,
      occurredAt: originalTime?.input === date ? originalTime.iso : time.toISOString(),
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(source === 'SMS' ? { sender: sender.trim() } : {}),
      ...(account ? { accountId: account.id } : {}),
      ...(externalId ? { externalId } : {}),
    });
  }

  function applyCandidate(candidate: CaptureInput) {
    const input = toLocalInput(candidate.occurredAt);
    setType(candidate.type);
    setAmount(toPoundsText(candidate.amount));
    setTitle(candidate.title ?? '');
    setSender(candidate.sender ?? sender);
    setAccountId(candidate.accountId ?? '');
    setCurrency(candidate.currency);
    setDate(input);
    setOriginalTime({ input, iso: candidate.occurredAt });
    setExternalId(candidate.externalId);
    setError('');
    setPasting(false);
  }

  async function stage() {
    if (!draft) return;
    setError('');
    try {
      await onStage(draft);
    } catch (failure) {
      setError(messageFor(failure));
    }
  }

  return (
    <Dialog
      open
      title={say(`ضيف ${sourceLabel(source)} يدويًا`, `Add ${tr(sourceLabel(source))} manually`)}
      onClose={onClose}
      footer={
        pasting ? undefined : draft ? (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setDraft(null);
                setError('');
              }}
            >
              {tr('عدّل البيانات')}
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                void stage();
              }}
            >
              {tr('وافق وضيف للمراجعة')}
            </Button>
          </>
        ) : (
          <Button onClick={review}>{tr('راجع البيانات')}</Button>
        )
      }
    >
      {pasting && onPreviewSms ? (
        <SmsPreviewForm
          initialSender={sender}
          initialDate={date}
          onPreview={onPreviewSms}
          onCandidate={applyCandidate}
          onManual={(nextSender, nextDate) => {
            setSender(nextSender);
            setDate(nextDate);
            setExternalId(undefined);
            setOriginalTime(null);
            setError('');
            setPasting(false);
          }}
        />
      ) : draft ? (
        <div className="flex flex-col gap-3 text-body">
          <p>
            {tr('راجع البيانات دي قبل إرسالها لقائمة المراجعة. التسجيل في حسابك يحتاج تأكيد تاني.')}
          </p>
          <p className="text-body-strong">
            {draft.title || tr(sourceLabel(source))} ·{' '}
            {draft.type === 'EXPENSE' ? tr('مصروف') : tr('دخل')}
          </p>
          <p>
            <bdi>{formatPiastres(draft.amount, draft.currency)}</bdi> · {date.replace('T', ' ')}
          </p>
          {draft.sender && (
            <p>
              {tr('البنك:')} {draft.sender}
            </p>
          )}
          <p>
            {tr('الحساب:')} {account?.name ?? tr('هتختاره وقت التسجيل')}
          </p>
          {error && (
            <p role="alert" className="text-danger-500">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-caption text-ink-600">
            {tr('راجع البيانات قبل إضافتها لقائمة المراجعة.')}
          </p>
          {originalTime && (
            <p className="text-caption text-brand-600">
              {tr('دي بيانات المعاينة. تقدر تعدّل أي حقل قبل إضافتها.')}
            </p>
          )}
          {source === 'SMS' && onPreviewSms && (
            <Button
              variant="secondary"
              className="self-start"
              onClick={() => {
                setError('');
                setPasting(true);
              }}
            >
              {tr('الصق رسالة للمعاينة')}
            </Button>
          )}
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('النوع')}
            <select
              className={controlClass(false)}
              value={type}
              onChange={(event) => {
                setType(event.target.value as CaptureInput['type']);
              }}
            >
              <option value="EXPENSE">{tr('مصروف')}</option>
              <option value="INCOME">{tr('دخل')}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('المبلغ')}
            <input
              className={controlClass(false)}
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('التاريخ والوقت')}
            <input
              className={controlClass(false)}
              type="datetime-local"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('الوصف (اختياري)')}
            <input
              className={controlClass(false)}
              maxLength={60}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
            />
          </label>
          {source === 'SMS' && (
            <label className="flex flex-col gap-1 text-caption-medium">
              {tr('اسم البنك أو المرسل')}
              <input
                className={controlClass(false)}
                maxLength={80}
                value={sender}
                onChange={(event) => {
                  setSender(event.target.value);
                }}
              />
            </label>
          )}
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('الحساب (اختياري)')}
            <select
              className={controlClass(false)}
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
              }}
            >
              <option value="">{tr('اختاره وقت التسجيل')}</option>
              {accounts
                .filter((entry) => !entry.archived)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name} · {entry.currency}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-caption-medium">
            {tr('العملة')}
            <select
              className={controlClass(false)}
              value={unit}
              disabled={Boolean(account)}
              onChange={(event) => {
                setCurrency(event.target.value);
              }}
            >
              {CURRENCIES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
              {!CURRENCIES.some((entry) => entry.value === unit) && (
                <option value={unit}>{unit}</option>
              )}
            </select>
          </label>
          {error && (
            <p role="alert" className="text-caption text-danger-500">
              {error}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
